import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../src/styles/globals.css", import.meta.url), "utf8");

describe("cenas por tempo (globals.css)", () => {
  it("toda peça de cena nasce escondida e sai em 0,35 s, sem atraso", () => {
    expect(css).toMatch(/\.scene-item\s*{[^}]*opacity:\s*0;[^}]*transition:\s*opacity 0\.35s[^}]*}/);
  });

  for (const scene of ["hero", "flow", "in"]) {
    it(`a cena ${scene} mostra as peças dela, entrando em 0,5 s com atraso 120ms + --n x 60ms`, () => {
      // A regra é compartilhada pelas três cenas (seletores separados por vírgula): acha o bloco que contém o seletor da cena.
      const rule = css.match(new RegExp(`\\[data-scene="${scene}"\\] \\.scene-item\\[data-scene-item~="${scene}"\\][^{]*{([^}]*)}`));
      expect(rule, `regra da cena ${scene}`).not.toBeNull();
      expect(rule![1]).toContain("opacity: 1");
      expect(rule![1]).toContain("calc(120ms + var(--n, 0) * 60ms)");
      expect(rule![1]).toContain("0.5s");
    });
  }

  it("o título do fluxo anda por tempo: letras escondidas depois de a peça sumir (k-park) e sobem com a cena ativa", () => {
    expect(css).toContain("@keyframes k-park");
    expect(css).toMatch(/\.k-scene \.k-char\s*{[^}]*k-park 0\.01s 0\.4s both/);
    expect(css).toMatch(/\[data-scene="flow"\] \.k-scene \.k-char[^{]*{[^}]*k-rise[^}]*k-stretch/);
    expect(css).toMatch(/\[data-scene="in"\] \.k-scene \.k-char[^{]*{[^}]*k-rise[^}]*k-stretch/); // o título do vídeo final usa o mesmo
  });

  it("não sobrou o título preso à rolagem (.k-scroll)", () => {
    expect(css).not.toContain(".k-scroll");
  });
});

describe("letras dos títulos (rápidas)", () => {
  it("sobem em 0,45 s e esticam em 0,55 s, no hero (.k-hero) e nas cenas (.k-scene)", () => {
    const rises = css.match(/k-rise(?:-late)? 0\.45s/g) ?? [];
    const stretches = css.match(/k-stretch(?:-late)? 0\.55s/g) ?? [];
    expect(rises.length).toBeGreaterThanOrEqual(3); // hero (done), hero (late), cenas
    expect(stretches.length).toBeGreaterThanOrEqual(3);
  });
});

describe("o carrossel de clientes nunca aparece sem o conteúdo do fluxo", () => {
  it("não existe cena só de clientes: nenhuma regra de cena `clients`", () => {
    expect(css).not.toContain('data-scene="clients"');
    expect(css).not.toContain("data-scene-item~=\"clients\"");
  });
});
