/**
 * Mede os quadros de verdade e diz quando o aparelho não está dando conta. Só entram quadros em que algo se movia (rolagem
 * e animação), nunca o ocioso. Uma travada isolada não conta (vale a mediana de uma janela), nem o começo (o carregamento
 * inicial é sempre mais lento), nem quadros absurdos (aba em segundo plano). Avisa uma vez só e depois para.
 */
export type GovernorOptions = {
  onSlow: () => void;
  /** Mediana acima disso (ms) é lento: 26 ms ≈ menos de 38 quadros por segundo. */
  slowMs?: number;
  windowFrames?: number;
  warmupFrames?: number;
};

const IGNORE_ABOVE_MS = 1000;

export function createGovernor({ onSlow, slowMs = 26, windowFrames = 45, warmupFrames = 30 }: GovernorOptions) {
  const ring: number[] = [];
  let seen = 0;
  let done = false;
  return {
    sample(ms: number): void {
      if (done || !(ms > 0) || ms > IGNORE_ABOVE_MS) return;
      if (seen++ < warmupFrames) return;
      ring.push(ms);
      if (ring.length > windowFrames) ring.shift();
      if (ring.length < windowFrames) return;
      const median = [...ring].sort((a, b) => a - b)[windowFrames >> 1];
      if (median > slowMs) {
        done = true;
        onSlow();
      }
    },
  };
}
