import { frameUrl, type FrameManifest, type Tier } from "./manifest";

export type { Tier } from "./manifest";

export interface FrameStoreOptions {
  /** Máximo de bitmaps decodificados ao mesmo tempo (padrão 20). */
  windowSize?: number;
  /** 2 = carrega só os índices pares (economia de dados). */
  stride?: 1 | 2;
  fetchImpl?: typeof fetch;
  decode?: (blob: Blob) => Promise<ImageBitmap>;
  /** Chamado quando um frame termina de ser decodificado (permite redesenhar depois de um salto de scroll). */
  onDecoded?: (index: number) => void;
}

const MAX_CONCURRENT = 4;

/**
 * Guarda os frames de um vídeo: os bytes comprimidos de tudo que já foi baixado e, decodificados,
 * só os que estão numa janela ao redor da posição atual (um frame 1920×1080 decodificado pesa ~8 MB).
 */
export class FrameStore {
  private windowSize: number;
  private readonly stride: 1 | 2;
  private readonly fetchImpl: typeof fetch;
  private readonly decode: (blob: Blob) => Promise<ImageBitmap>;
  private readonly onDecoded?: (index: number) => void;

  private readonly blobs = new Map<number, Blob>();
  private readonly bitmaps = new Map<number, ImageBitmap>();
  private readonly pending = new Set<number>();
  private readonly pinned = new Set<number>();
  private wanted = new Set<number>();
  private queue: number[] = [];
  private active = 0;
  private poster: { index: number; bitmap: ImageBitmap } | null = null;
  /** Último frame mostrado: fica decodificado mesmo fora da janela, até outro tomar o lugar. */
  private heldIndex: number | null = null;
  private waiters: Array<() => void> = [];
  private disposed = false;

  constructor(
    private readonly manifest: FrameManifest,
    private readonly tier: Tier,
    opts: FrameStoreOptions = {},
  ) {
    this.windowSize = opts.windowSize ?? 20;
    this.stride = opts.stride ?? 1;
    this.fetchImpl = opts.fetchImpl ?? ((url) => fetch(url));
    this.decode = opts.decode ?? ((blob) => createImageBitmap(blob));
    this.onDecoded = opts.onDecoded;
  }

  /** Frame já decodificado que nunca sai da memória (o primeiro, que vem embutido na página). */
  setPoster(index: number, bitmap: ImageBitmap): void {
    this.poster = { index, bitmap };
  }

  /**
   * Muda o centro da janela: libera o que saiu dela e carrega, do centro para fora, o que falta.
   * `direction` (+1 rolando para frente, -1 para trás) põe a janela na frente de quem rola: dois frames adiante para cada um atrás.
   */
  request(centerIndex: number, direction: -1 | 0 | 1 = 0): void {
    if (this.disposed) return;
    this.wanted = new Set([...this.windowIndices(centerIndex, direction), ...this.pinned]);
    for (const [index, bitmap] of this.bitmaps) {
      if (!this.wanted.has(index) && index !== this.heldIndex) {
        bitmap.close();
        this.bitmaps.delete(index);
      }
    }
    this.queue = [...this.wanted].filter((i) => !this.bitmaps.has(i) && !this.pending.has(i));
    this.pump();
  }

  /** Muda o tamanho da janela (vale a partir do próximo `request`). */
  setWindowSize(size: number): void {
    this.windowSize = Math.max(1, Math.floor(size));
  }

  /** Mantém este frame decodificado mesmo fora da janela (o primeiro, que a página mostra antes de o palco existir). */
  pin(index: number): void {
    this.pinned.add(index);
  }

  /**
   * Libera a memória dos frames decodificados (um frame de 1920 px decodificado pesa ~8 MB) quando o palco está longe da
   * tela. Os bytes já baixados ficam: ao voltar, `request` só decodifica de novo. O que ainda está chegando é descartado.
   */
  release(): void {
    this.heldIndex = null;
    this.wanted = new Set(this.pinned);
    this.queue = [];
    for (const [index, bitmap] of this.bitmaps) {
      if (!this.pinned.has(index)) {
        bitmap.close();
        this.bitmaps.delete(index);
      }
    }
  }

  /** Frame exato, se estiver decodificado. */
  get(index: number): ImageBitmap | null {
    return this.bitmaps.get(index) ?? (this.poster?.index === index ? this.poster.bitmap : null);
  }

  /** Frame decodificado mais próximo de `index` (empate: o mais antigo); `null` se não há nenhum. */
  nearest(index: number): { index: number; bitmap: ImageBitmap } | null {
    let best: { index: number; bitmap: ImageBitmap } | null = null;
    const consider = (i: number, bitmap: ImageBitmap) => {
      if (!best) return void (best = { index: i, bitmap });
      const d = Math.abs(i - index);
      const bd = Math.abs(best.index - index);
      if (d < bd || (d === bd && i < best.index)) best = { index: i, bitmap };
    };
    for (const [i, bitmap] of this.bitmaps) consider(i, bitmap);
    if (this.poster) consider(this.poster.index, this.poster.bitmap);
    return best;
  }

  /**
   * Marca o frame que está na tela. Num pulo de rolagem a janela sai de cima dele antes de o destino chegar; sem isto o
   * palco cairia no pôster (o primeiro frame) e o vídeo voltaria ao começo antes de ir para a frente.
   */
  hold(index: number): void {
    this.heldIndex = index;
  }

  /**
   * Frame para mostrar quando o exato de `index` ainda não chegou. Com a rolagem em andamento escolhe o mais próximo do
   * lado de onde ela veio (para frente: o maior índice que não passa de `index`; para trás: o menor que não fica aquém),
   * assim o vídeo nunca anda ao contrário. Parado, ou sem nada desse lado, vale o mais próximo de qualquer lado.
   */
  fallback(index: number, direction: -1 | 0 | 1): { index: number; bitmap: ImageBitmap } | null {
    if (direction === 0) return this.nearest(index);
    let best: { index: number; bitmap: ImageBitmap } | null = null;
    const consider = (i: number, bitmap: ImageBitmap) => {
      const onSide = direction === 1 ? i <= index : i >= index;
      if (!onSide) return;
      if (!best || Math.abs(i - index) < Math.abs(best.index - index)) best = { index: i, bitmap };
    };
    for (const [i, bitmap] of this.bitmaps) consider(i, bitmap);
    if (this.poster) consider(this.poster.index, this.poster.bitmap);
    return best ?? this.nearest(index);
  }

  /** Resolve quando não há nada baixando nem na fila. */
  idle(): Promise<void> {
    if (this.active === 0 && this.queue.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
  }

  dispose(): void {
    this.disposed = true;
    for (const bitmap of this.bitmaps.values()) bitmap.close();
    this.poster?.bitmap.close();
    this.bitmaps.clear();
    this.blobs.clear();
    this.poster = null;
    this.queue = [];
    this.wanted.clear();
  }

  private windowIndices(center: number, direction: -1 | 0 | 1): number[] {
    const { frames } = this.manifest;
    const c = Math.min(Math.max(Math.round(center), 0), frames - 1);
    const out: number[] = [];
    const take = (i: number) => {
      if (i >= 0 && i < frames && i % this.stride === 0 && out.length < this.windowSize) out.push(i);
    };
    take(c);
    for (let d = 1; d < frames && out.length < this.windowSize; d++) {
      if (direction === 0) {
        take(c + d);
        take(c - d);
      } else {
        // 2 adiante, 1 atrás: (d = 1: +1 +2 −1) (d = 2: +3 +4 −2) ...
        take(c + direction * (2 * d - 1));
        take(c + direction * 2 * d);
        take(c - direction * d);
      }
    }
    return out;
  }

  private pump(): void {
    while (this.active < MAX_CONCURRENT && this.queue.length > 0) {
      const index = this.queue.shift()!;
      if (!this.wanted.has(index) || this.pending.has(index) || this.bitmaps.has(index)) continue;
      this.pending.add(index);
      this.active++;
      void this.load(index).finally(() => {
        this.pending.delete(index);
        this.active--;
        this.pump();
        this.notifyIfIdle();
      });
    }
    this.notifyIfIdle();
  }

  private notifyIfIdle(): void {
    if (this.active === 0 && this.queue.length === 0) {
      const waiters = this.waiters;
      this.waiters = [];
      waiters.forEach((resolve) => resolve());
    }
  }

  private async load(index: number): Promise<void> {
    try {
      let blob = this.blobs.get(index);
      if (!blob) {
        const res = await this.fetchImpl(frameUrl(this.manifest, this.tier, index));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        blob = await res.blob();
        this.blobs.set(index, blob);
      }
      if (this.disposed || !this.wanted.has(index)) return;
      const bitmap = await this.decode(blob);
      if (this.disposed || !this.wanted.has(index)) return void bitmap.close();
      this.bitmaps.set(index, bitmap);
      this.onDecoded?.(index);
    } catch {
      // O frame fica ausente; a próxima chamada de request() tenta de novo.
    }
  }
}
