import { frameLoop } from "../choreo/frame-loop";
import { createGovernor } from "./governor";
import { initialLevel, readSignals, type PerfLevel } from "./level";

let level: PerfLevel | null = null;
let stopGovernor: (() => void) | null = null;
const subscribers = new Set<(level: PerfLevel) => void>();

function apply(next: PerfLevel) {
  level = next;
  document.documentElement.dataset.perf = next;
}

/**
 * Nível atual. Na primeira chamada lê os sinais do aparelho e, se ainda for `full`, passa a medir os quadros: se a
 * rolagem ficar sustentadamente lenta, rebaixa para `lite` (e nunca volta sozinho, para não ficar alternando).
 * No servidor é sempre `full`.
 */
export function getPerfLevel(): PerfLevel {
  if (typeof window === "undefined") return "full";
  if (level === null) {
    const signals = readSignals();
    apply(initialLevel(signals));
    if (level === "full" && !signals.override && !signals.automation) {
      const governor = createGovernor({ onSlow: () => setPerfLevel("lite", { auto: true }) });
      stopGovernor = frameLoop().onMotionFrame((ms) => governor.sample(ms));
    }
  }
  return level!;
}

export function setPerfLevel(next: PerfLevel, opts: { auto?: boolean } = {}): void {
  getPerfLevel();
  if (opts.auto && next === "full") return;
  if (next === level) return;
  apply(next);
  if (typeof performance !== "undefined") performance.mark(`perf:${next}`);
  subscribers.forEach((notify) => notify(next));
}

export function subscribePerf(callback: (level: PerfLevel) => void): () => void {
  subscribers.add(callback);
  return () => void subscribers.delete(callback);
}

export function resetPerfForTests(): void {
  stopGovernor?.();
  stopGovernor = null;
  subscribers.clear();
  level = null;
}
