import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../src/components/${f}`, import.meta.url), "utf8");

// A seção do chatbot não tem degradê nem em cima nem embaixo: o cartão branco entra e sai com borda reta.
// O degradê de borda vem do `edge` do StageShell (a seção que chega o desenha acima do próprio topo).
describe("seção do chatbot sem degradê", () => {
  it("o chat não pede degradê de borda (topo)", () => {
    expect(read("ChatSection.tsx")).not.toMatch(/edge=/);
  });

  it("o vídeo final, que chega por cima do fim do chat, também não (parte de baixo do chat)", () => {
    expect(read("Video2Stage.tsx")).not.toMatch(/edge=/);
  });

  it("o chat não desenha degradê próprio", () => {
    expect(read("ChatSection.tsx")).not.toMatch(/gradient/);
  });
});
