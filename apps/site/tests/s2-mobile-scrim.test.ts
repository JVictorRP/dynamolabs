import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hero = readFileSync(new URL("../src/components/HeroStage.tsx", import.meta.url), "utf8");

// No celular o conteúdo da seção 2 ocupa a metade direita da tela e o véu radial do desktop não o cobre: precisa de um véu próprio.
describe("véu da seção 2 no celular", () => {
  const tag = hero.match(/<div[^>]*data-scrim="s2-mobile"[\s\S]*?\/>/)?.[0] ?? "";

  it("existe, só aparece abaixo do breakpoint md e entra junto com o véu do desktop", () => {
    expect(tag).not.toBe("");
    expect(tag).toMatch(/md:hidden/);
    expect(tag).toMatch(/ramp\(T\.s2Title\[0\] - 0\.04, T\.s2Title\[0\] \+ 0\.08\)/);
  });

  it("escurece a metade direita (texto) bem mais que o do desktop e protege a faixa de logos embaixo", () => {
    expect(tag).toMatch(/linear-gradient\(90deg/);
    expect(tag).toMatch(/linear-gradient\(0deg/);
    const alphas = [...tag.matchAll(/rgba\(10,10,10,(0?\.\d+)\)/g)].map((m) => Number(m[1]));
    expect(Math.max(...alphas)).toBeGreaterThanOrEqual(0.9);
  });
});
