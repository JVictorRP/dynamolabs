/**
 * Decide, a partir dos eventos da roda, quando a rolagem guiada deve pular para a próxima parada. A ideia é o GESTO, não
 * a distância: o primeiro clique da roda depois de uma pausa pede o pulo, e o resto do gesto é engolido, porque o tamanho
 * de um clique muda de sistema para sistema (100 px no Windows, bem menos e com aceleração no Mac).
 *
 * O trackpad fica de fora: ele manda um fluxo de eventos pequenos, a cada ~16 ms, que nunca se parece com um clique
 * isolado, então passa direto e a rolagem continua livre. Pinça de zoom (Ctrl) e rolagem horizontal também.
 */
export type WheelSample = { deltaX: number; deltaY: number; deltaMode: number; ctrlKey: boolean; time: number };
export type WheelDecision = { action: "pass" } | { action: "swallow" } | { action: "jump"; direction: 1 | -1; target: number };

export type WheelGuideOptions = {
  /** Pausa (ms) que separa um gesto do outro. */
  idleMs?: number;
  /** Quanto tempo (ms) a rolagem guiada fica travada depois de um pulo (um pouco mais que a animação). */
  lockMs?: number;
  /** Menor movimento (px) de um evento isolado que ainda conta como clique da roda (o começo de um trackpad costuma vir com 1 a 5). */
  minNotchPx?: number;
};

export function createWheelGuide({ idleMs = 140, lockMs = 1300, minNotchPx = 8 }: WheelGuideOptions = {}) {
  let last = Number.NEGATIVE_INFINITY;
  let lockedUntil = 0;
  let gestureJumped = false;
  return {
    /** `resolve(direction)` devolve a posição da próxima parada, ou `null` se não há (aí a rolagem segue livre). */
    handle(s: WheelSample, resolve: (direction: 1 | -1) => number | null): WheelDecision {
      if (s.ctrlKey || Math.abs(s.deltaX) > Math.abs(s.deltaY) || s.deltaY === 0) return { action: "pass" };
      const idle = s.time - last;
      last = s.time;
      if (idle >= idleMs) gestureJumped = false; // pausa: começa outro gesto
      if (s.time < lockedUntil || gestureJumped) return { action: "swallow" };
      const isNotch = s.deltaMode >= 1 || Math.abs(s.deltaY) >= minNotchPx;
      if (idle < idleMs || !isNotch) return { action: "pass" };
      const direction = s.deltaY > 0 ? 1 : -1;
      const target = resolve(direction);
      if (target === null) return { action: "pass" };
      gestureJumped = true;
      lockedUntil = s.time + lockMs;
      return { action: "jump", direction, target };
    },
    /** Libera a trava (a pessoa passou a rolar de outro jeito no meio do pulo). */
    cancel() {
      lockedUntil = 0;
      gestureJumped = false;
    },
  };
}
