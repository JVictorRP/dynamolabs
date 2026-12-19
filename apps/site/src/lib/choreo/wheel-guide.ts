/**
 * Decide, a partir dos eventos da roda, quando a rolagem guiada deve pular para a próxima parada. A ideia é o GESTO, não
 * a distância: o primeiro evento da roda depois de uma pausa pede o pulo, e o resto do gesto é engolido. Vale para o clique
 * da roda do mouse (cujo tamanho muda de sistema para sistema: 100 px no Windows, bem menos e com aceleração no Mac) e
 * também para o trackpad e o Magic Mouse: eles mandam um fluxo de eventos pequenos a cada ~16 ms, com a inércia no fim, e
 * tudo isso é um gesto só (a pausa de `idleMs` separa um do outro), então uma passada de dedo leva a uma seção.
 *
 * Pinça de zoom (Ctrl) e rolagem horizontal passam direto.
 */
export type WheelSample = { deltaX: number; deltaY: number; deltaMode: number; ctrlKey: boolean; time: number };
export type WheelDecision = { action: "pass" } | { action: "swallow" } | { action: "jump"; direction: 1 | -1; target: number };

export type WheelGuideOptions = {
  /** Pausa (ms) que separa um gesto do outro. */
  idleMs?: number;
  /** Quanto tempo (ms) a rolagem guiada fica travada depois de um pulo (um pouco mais que a animação). */
  lockMs?: number;
  /** Menor movimento (px) que ainda conta como gesto (abaixo disso é ruído do sensor). */
  minNotchPx?: number;
};

export function createWheelGuide({ idleMs = 140, lockMs = 1300, minNotchPx = 1 }: WheelGuideOptions = {}) {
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
      const isGesture = s.deltaMode >= 1 || Math.abs(s.deltaY) >= minNotchPx;
      // Só o primeiro evento depois da pausa pede o pulo; no meio de um gesto que ficou livre (ex.: dentro do chat) tudo passa.
      if (idle < idleMs || !isGesture) return { action: "pass" };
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
