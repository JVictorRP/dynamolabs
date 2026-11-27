import { describe, expect, it, vi } from "vitest";
import { createGovernor } from "../src/lib/perf/governor";

const feed = (g: ReturnType<typeof createGovernor>, ms: number, n: number) => {
  for (let i = 0; i < n; i++) g.sample(ms);
};

describe("createGovernor (decide, medindo os quadros de verdade, se o aparelho não dá conta)", () => {
  it("aparelho que entrega 60 fps nunca é rebaixado", () => {
    const onSlow = vi.fn();
    feed(createGovernor({ onSlow }), 16.7, 1000);
    expect(onSlow).not.toHaveBeenCalled();
  });

  it("quadros de ~38 ms (26 fps) sustentados rebaixam, uma vez só", () => {
    const onSlow = vi.fn();
    const g = createGovernor({ onSlow });
    feed(g, 38, 300);
    expect(onSlow).toHaveBeenCalledTimes(1);
  });

  it("ignora o começo (carregamento inicial é sempre mais lento que o resto)", () => {
    const onSlow = vi.fn();
    const g = createGovernor({ onSlow, warmupFrames: 30, windowFrames: 45 });
    feed(g, 80, 30); // aquecimento: não conta
    feed(g, 16.7, 45);
    expect(onSlow).not.toHaveBeenCalled();
  });

  it("uma travada isolada não rebaixa (a mediana manda, não o pior quadro)", () => {
    const onSlow = vi.fn();
    const g = createGovernor({ onSlow, warmupFrames: 0, windowFrames: 45 });
    for (let i = 0; i < 300; i++) g.sample(i % 15 === 0 ? 120 : 16.7); // 1 em 15 trava
    expect(onSlow).not.toHaveBeenCalled();
  });

  it("quadros absurdos (aba em segundo plano, tela bloqueada) não entram na conta", () => {
    const onSlow = vi.fn();
    const g = createGovernor({ onSlow, warmupFrames: 0, windowFrames: 45 });
    feed(g, 16.7, 20);
    feed(g, 4000, 100);
    feed(g, 16.7, 100);
    expect(onSlow).not.toHaveBeenCalled();
  });

  it("depois de rebaixar não mede mais nada", () => {
    const onSlow = vi.fn();
    const g = createGovernor({ onSlow, warmupFrames: 0, windowFrames: 10 });
    feed(g, 50, 100);
    expect(onSlow).toHaveBeenCalledTimes(1);
  });
});
