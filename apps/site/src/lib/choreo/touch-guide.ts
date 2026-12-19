/**
 * Rolagem guiada por toque (celular): um gesto de dedo pula (animado) para a próxima parada, como uma girada da roda no
 * desktop. A decisão sai do PRIMEIRO movimento do gesto: se é vertical e há parada na direção, pula e engole o resto do
 * gesto (inclusive a pausa com o dedo parado e a inércia); senão o gesto inteiro passa e a rolagem é a nativa do navegador.
 * Decidir no primeiro movimento é o que permite cancelar a rolagem nativa (depois que ela começa, o navegador ignora o cancelamento).
 */
export type TouchSample = { deltaX: number; deltaY: number; time: number };
export type TouchDecision = { action: "pass" } | { action: "swallow" } | { action: "jump"; direction: 1 | -1; target: number };

export type TouchGuideOptions = {
  /** Quanto tempo (ms) a rolagem guiada fica travada depois de um pulo (um pouco mais que a animação). */
  lockMs?: number;
};

export function createTouchGuide({ lockMs = 1300 }: TouchGuideOptions = {}) {
  let mode: "undecided" | "pass" | "jump" = "undecided";
  let lockedUntil = 0;
  return {
    /** Começo de um gesto (`touchstart`). */
    start() {
      mode = "undecided";
    },
    /** `deltaY > 0` = dedo subindo = a página desce. `resolve(direction)` devolve a próxima parada ou `null`. */
    move(s: TouchSample, resolve: (direction: 1 | -1) => number | null): TouchDecision {
      if (mode === "jump" || s.time < lockedUntil) return { action: "swallow" };
      if (mode === "pass") return { action: "pass" };
      if (s.deltaX === 0 && s.deltaY === 0) return { action: "pass" }; // ainda não é um movimento
      if (Math.abs(s.deltaX) > Math.abs(s.deltaY)) {
        mode = "pass";
        return { action: "pass" };
      }
      const direction = s.deltaY > 0 ? 1 : -1;
      const target = resolve(direction);
      if (target === null) {
        mode = "pass";
        return { action: "pass" };
      }
      mode = "jump";
      lockedUntil = s.time + lockMs;
      return { action: "jump", direction, target };
    },
  };
}

/** `true` se `y` está dentro de `[start, end]` (inclusive nas duas pontas). */
export function inRange([start, end]: [number, number], y: number): boolean {
  return y >= start && y <= end;
}
