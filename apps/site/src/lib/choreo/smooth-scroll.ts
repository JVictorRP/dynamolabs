import type Lenis from "lenis";
import { getPerfLevel, subscribePerf } from "../perf/perf";
import { frameLoop } from "./frame-loop";

let lenis: Lenis | null = null;
let removeTask: (() => void) | null = null;
let loading = false;
let off = false;
let hooked = false;

/** Desliga o scroll suave e devolve a rolagem ao navegador (que roda na GPU, fora da thread principal). */
function disable() {
  off = true;
  removeTask?.();
  removeTask = null;
  lenis?.destroy();
  lenis = null;
}

/**
 * Liga o scroll suave (Lenis) uma única vez. O Lenis é baixado depois da hidratação (fica fora do JavaScript inicial,
 * que tem orçamento) e, até ele chegar, a rolagem é a do navegador. Com "reduzir movimento" ativado, ou no modo leve
 * (aparelho fraco: a rolagem do próprio navegador não depende da thread principal), nem é baixado: devolve `null`.
 * Com o Lenis ligado, a roda do mouse faz a rolagem guiada (ver guided-scroll.ts).
 */
export function ensureSmoothScroll(): Lenis | null {
  if (typeof window === "undefined") return null;
  if (!hooked) {
    hooked = true;
    subscribePerf((level) => level === "lite" && disable());
  }
  if (off || window.matchMedia("(prefers-reduced-motion: reduce)").matches || getPerfLevel() === "lite") return null;
  if (!lenis && !loading) {
    loading = true;
    // O Lenis e a rolagem guiada vêm juntos, depois da hidratação (fora do JavaScript inicial, que tem orçamento).
    void Promise.all([import("lenis"), import("./guided-scroll")]).then(([{ default: Lenis }, guided]) => {
      if (off) return;
      const instance = new Lenis({ lerp: 0.12, smoothWheel: true, ...(guided.guidedScrollEnabled() ? { virtualScroll: guided.guidedWheel(() => lenis) } : {}) });
      // No laço único de quadros (roda antes das leituras). Fica acordado só enquanto o Lenis anima; a roda do mouse o acorda.
      removeTask = frameLoop().add({ scroll: (time) => instance.raf(time), write: () => Boolean(instance.isScrolling) });
      lenis = instance;
    });
  }
  return lenis;
}

/** Rola até `y` (px do documento), de forma suave se possível. */
export function scrollToY(y: number, opts: { immediate?: boolean } = {}): void {
  const instance = ensureSmoothScroll();
  if (instance) {
    instance.scrollTo(y, { immediate: opts.immediate });
    frameLoop().wake();
  } else window.scrollTo({ top: y });
}
