/**
 * Laço único de quadros do site. Antes, cada palco (e o scroll suave) tinha o seu `requestAnimationFrame`, e cada um
 * lia o layout (`getBoundingClientRect`) DEPOIS de o anterior gravar variáveis CSS: o navegador refazia estilo e layout
 * no meio do quadro, várias vezes. Aqui os quadros têm fases: primeiro todo mundo LÊ, depois todo mundo GRAVA, e por fim
 * roda o que foi pedido com `request` (o desenho do canvas), já com os valores do quadro.
 *
 * O laço dorme quando nada se move (nenhum `requestAnimationFrame` pendente) e acorda com rolagem, roda, toque, tecla,
 * redimensionamento, ou quando entra uma tarefa ou um pedido novo.
 */
export type FrameTask = {
  /** Move a rolagem (o scroll suave). Roda antes de todas as leituras: mexer na posição de rolagem não suja o layout. */
  scroll?(now: number): void;
  /** Só lê (layout, posição de rolagem). Roda antes de qualquer escrita do quadro. */
  read?(now: number, dt: number): void;
  /** Grava no DOM e dispara os callbacks. Devolver `true` diz que ainda há movimento (mantém o laço acordado). */
  write?(now: number, dt: number): boolean | void;
};

export type FrameLoopEnv = {
  raf(cb: (now: number) => void): number;
  caf(id: number): void;
  /** Liga `cb` a eventos que devem acordar o laço; devolve a função que desliga. */
  listen(events: readonly string[], cb: () => void): () => void;
};

export type FrameLoop = {
  add(task: FrameTask): () => void;
  /** Roda `cb` no fim do quadro atual (se chamado durante um quadro) ou no próximo. O mesmo `cb` pedido várias vezes roda uma só vez. */
  request(cb: () => void): void;
  /** Avisa a duração (ms) de cada quadro com movimento. O quadro que acordou o laço não conta (o intervalo não é de um quadro). */
  onMotionFrame(cb: (ms: number) => void): () => void;
  wake(): void;
};

const WAKE_EVENTS = ["scroll", "wheel", "touchstart", "keydown", "resize"] as const;
/** Quadros parados seguidos antes de dormir (~0,3 s a 60 Hz): cobre o fim da suavização do progresso. */
const IDLE_FRAMES = 20;
const MAX_DT = 0.1;
const FIRST_DT = 1 / 60;

export function createFrameLoop(env: FrameLoopEnv): FrameLoop {
  const tasks = new Set<FrameTask>();
  const motionListeners = new Set<(ms: number) => void>();
  let queue = new Set<() => void>();
  let rafId: number | null = null;
  let unlisten: (() => void) | null = null;
  let lastTime: number | null = null;
  let still = 0;

  const guard = (fn: () => void) => {
    try {
      fn();
    } catch (error) {
      console.error(error);
    }
  };

  function ensureRunning() {
    still = 0;
    if (rafId === null) rafId = env.raf(tick);
  }

  function stop() {
    if (rafId !== null) env.caf(rafId);
    rafId = null;
    lastTime = null;
    still = 0;
  }

  function tick(now: number) {
    rafId = null;
    const gap = lastTime === null ? null : now - lastTime;
    const dt = gap === null ? FIRST_DT : Math.min(gap / 1000, MAX_DT);
    lastTime = now;

    const list = [...tasks];
    for (const task of list) if (task.scroll) guard(() => task.scroll!(now));
    for (const task of list) if (task.read) guard(() => task.read!(now, dt));
    let moving = false;
    for (const task of list) {
      if (task.write) guard(() => void (task.write!(now, dt) && (moving = true)));
    }
    // O desenho vai por último; um pedido feito durante o desenho fica para o próximo quadro.
    const due = queue;
    queue = new Set();
    for (const cb of due) guard(cb);

    if (moving && gap !== null) for (const cb of motionListeners) guard(() => cb(gap));
    still = moving || queue.size > 0 ? 0 : still + 1;
    if (tasks.size === 0 && queue.size === 0) return void stop();
    if (still >= IDLE_FRAMES) return void stop();
    rafId = env.raf(tick);
  }

  const attach = () => {
    unlisten ??= env.listen(WAKE_EVENTS, ensureRunning);
  };
  const detach = () => {
    unlisten?.();
    unlisten = null;
  };

  return {
    add(task) {
      tasks.add(task);
      attach();
      ensureRunning();
      return () => {
        tasks.delete(task);
        if (tasks.size === 0) {
          detach();
          if (queue.size === 0) stop();
        }
      };
    },
    request(cb) {
      queue.add(cb);
      ensureRunning();
    },
    onMotionFrame(cb) {
      motionListeners.add(cb);
      return () => void motionListeners.delete(cb);
    },
    wake: ensureRunning,
  };
}

/** Ambiente do navegador (com reserva em `setTimeout` onde não há `requestAnimationFrame`, como nos testes em Node). */
function browserEnv(): FrameLoopEnv {
  const hasRaf = typeof requestAnimationFrame === "function";
  return {
    raf: hasRaf ? (cb) => requestAnimationFrame(cb) : (cb) => setTimeout(() => cb(performance.now()), 16) as unknown as number,
    caf: hasRaf ? (id) => cancelAnimationFrame(id) : (id) => clearTimeout(id),
    listen(events, cb) {
      if (typeof window === "undefined") return () => {};
      for (const e of events) window.addEventListener(e, cb, { passive: true });
      return () => events.forEach((e) => window.removeEventListener(e, cb));
    },
  };
}

let shared: FrameLoop | null = null;
/** O laço do site (criado na primeira chamada, nunca no import: o módulo também é carregado no servidor). */
export function frameLoop(): FrameLoop {
  return (shared ??= createFrameLoop(browserEnv()));
}
