import { frameLoop } from "../choreo/frame-loop";
import { FrameStore } from "../frames/frame-store";
import type { Tier } from "../frames/manifest";
import { resolveTier } from "../frames/tier";
import { QUALITY } from "../perf/level";
import { getPerfLevel, subscribePerf } from "../perf/perf";
import { progressToFrame, videoProgress } from "../scroll/math";
import { createCanvas2dStage } from "./canvas2d-stage";
import { planDraw } from "./plan-draw";
import type { DrawPlan, StageHandle, StageOptions, StageRenderer } from "./types";

type Backend = { renderer: StageRenderer; scene: StageHandle["scene"]; camera: StageHandle["camera"]; renderAll: () => void; setScrims?: StageHandle["setScrims"] };

/**
 * O Three.js (r155+) só funciona em WebGL2. A sondagem usa um canvas DESCARTÁVEL: pedir um contexto ao canvas real
 * o prende àquele tipo e, se o WebGL depois falhasse, o canvas 2D de reserva nunca conseguiria o seu.
 */
const hasWebGL = (canvas: HTMLCanvasElement) => {
  const probe = canvas.ownerDocument ? canvas.ownerDocument.createElement("canvas") : canvas;
  return Boolean(probe.getContext("webgl2"));
};

/**
 * Cria o palco de um vídeo: carrega os frames (FrameStore) e os desenha num canvas em função do progresso.
 * O Three.js só é baixado se o navegador tiver WebGL; senão cai no canvas 2D.
 */
export async function createStage(canvas: HTMLCanvasElement, opts: StageOptions): Promise<StageHandle> {
  const { manifest } = opts;
  // Qualidade: no modo leve, frames pequenos, janela menor, menos pixels e sem antialias (ver src/lib/perf/level.ts).
  let level = getPerfLevel();
  let tier: Tier = resolveTier(opts.tier, QUALITY[level].tier, manifest.tiers);
  let progress = opts.initialProgress ?? 0;
  let last: DrawPlan | null = null;
  let disposed = false;
  let firstFrameMarked = false;
  let isActive = true;
  const videoAt = () => videoProgress(progress, opts.videoSpeed?.[tier] ?? 1);
  let lastIndex = progressToFrame(videoAt(), manifest.frames).index;
  let direction: -1 | 0 | 1 = 0;

  const makeStore = () => new FrameStore(manifest, tier, { stride: opts.stride, windowSize: QUALITY[level].windowSize, onDecoded: () => schedule() });
  let store = makeStore();
  // O primeiro frame mostrado é o da posição inicial (atualizar a página no meio não pisca o frame 0): ele fica sempre na
  // memória, e a janela começa a baixar já, em paralelo com o Three.js, em vez de esperar o renderer ficar pronto.
  store.pin(lastIndex);
  store.request(lastIndex);

  let ready = false; // o renderer ainda não existe enquanto o Three.js é baixado: os frames já podem estar chegando
  let backend: Backend | null = null;
  if (!opts.forceCanvas2d && hasWebGL(canvas)) {
    try {
      globalThis.dispatchEvent?.(new Event("stage:webgl-loading"));
      const { createWebGLStage } = await import("./webgl-stage");
      backend = createWebGLStage(canvas, { antialias: QUALITY[level].antialias, powerPreference: level === "lite" ? "default" : "high-performance" });
    } catch {
      backend = null; // sem GPU utilizável: segue para o canvas 2D
    }
  }
  const isWebGL = backend !== null;
  if (!backend) {
    const renderer = createCanvas2dStage(canvas);
    backend = { renderer, scene: null, camera: null, renderAll: () => paint() };
  }
  const active = backend;
  ready = true;

  function paint() {
    if (disposed || !ready || !isActive) return;
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const plan = planDraw(manifest, tier, videoAt(), { w, h });
    last = plan;
    if (plan.index !== lastIndex) {
      direction = plan.index > lastIndex ? 1 : -1;
      lastIndex = plan.index;
    }
    store.request(plan.index, direction);
    const a = store.get(plan.index);
    if (a) {
      const b = store.get(plan.next);
      active.renderer.draw(a, b ?? a, b ? plan.mix : 0, plan.crop);
      store.hold(plan.index);
      markFirstFrame();
      return;
    }
    // O frame exato ainda não chegou (pulo de rolagem): mostra o mais próximo do lado de onde a rolagem veio, nunca um que faça o vídeo voltar.
    const near = store.fallback(plan.index, direction);
    if (near) {
      active.renderer.draw(near.bitmap, near.bitmap, 0, plan.crop);
      store.hold(near.index);
      markFirstFrame();
    }
  }

  /** Marca (uma vez por palco) o instante em que o primeiro frame do vídeo apareceu: alimenta a medição de desempenho. */
  function markFirstFrame() {
    if (firstFrameMarked) return;
    firstFrameMarked = true;
    performance.mark(`stage:first-frame:${manifest.id}`);
  }

  /** Pede um desenho: no laço único de quadros, que desenha no fim do quadro atual (com o progresso já atualizado). */
  function schedule() {
    if (disposed) return;
    frameLoop().request(paint);
  }

  function resize() {
    const dpr = Math.min(globalThis.devicePixelRatio || 1, QUALITY[level].dprCap[tier]);
    active.renderer.resize(canvas.clientWidth || 1, canvas.clientHeight || 1, dpr);
    schedule();
  }

  // O aparelho não deu conta (medido pelos quadros): rebaixa sem recriar o palco. O antialias só vale na criação do contexto.
  const stopPerf = subscribePerf((next) => {
    if (disposed || next === level) return;
    level = next;
    const forced = QUALITY[level].tier;
    const wanted = forced ? resolveTier(opts.tier, forced, manifest.tiers) : null;
    if (wanted && wanted !== tier) {
      tier = wanted;
      store.dispose();
      store = makeStore();
      store.pin(lastIndex);
      active.renderer.release?.();
    }
    store.setWindowSize(QUALITY[level].windowSize);
    resize();
  });

  resize();
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
  observer?.observe(canvas);
  schedule();

  return {
    setProgress(p) {
      progress = p;
      schedule();
    },
    resize,
    setScrims(scrims) {
      active.setScrims?.(scrims);
      schedule();
    },
    render() {
      active.renderAll();
    },
    setActive(on) {
      if (on === isActive || disposed) return;
      isActive = on;
      if (on) return schedule();
      store.release();
      active.renderer.release?.();
    },
    async settled() {
      isActive = true; // quem espera o palco assentar quer os frames, mesmo que ele estivesse longe
      paint();
      await store.idle();
      paint();
    },
    dispose() {
      disposed = true;
      stopPerf();
      observer?.disconnect();
      store.dispose();
      active.renderer.dispose();
    },
    renderer: isWebGL ? "webgl" : "canvas2d",
    scene: active.scene,
    camera: active.camera,
    get lastDraw() {
      return last;
    },
  };
}
