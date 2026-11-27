import { describe, expect, it } from "vitest";
import { initialLevel, levelFromSearch, QUALITY } from "../src/lib/perf/level";

describe("initialLevel (o que dá para saber do aparelho antes de desenhar o primeiro quadro)", () => {
  it("aparelho comum: qualidade total", () => {
    expect(initialLevel({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe("full");
    expect(initialLevel({})).toBe("full"); // Safari/Firefox não informam memória nem rede: não presumimos que é fraco
  });

  it("modo de economia de dados do navegador pede o modo leve", () => {
    expect(initialLevel({ saveData: true })).toBe("lite");
  });

  it("rede 2G ou 3G pede o modo leve (os frames menores são 55% mais leves de baixar)", () => {
    for (const effectiveType of ["slow-2g", "2g", "3g"]) expect(initialLevel({ effectiveType }), effectiveType).toBe("lite");
    expect(initialLevel({ effectiveType: "4g" })).toBe("full");
  });

  it("pouca memória (2 GB ou menos) ou 2 núcleos ou menos pedem o modo leve; 4 GB e 4 núcleos ainda não (quem decide é a medição)", () => {
    expect(initialLevel({ deviceMemory: 2 })).toBe("lite");
    expect(initialLevel({ deviceMemory: 0.5 })).toBe("lite");
    expect(initialLevel({ hardwareConcurrency: 2 })).toBe("lite");
    expect(initialLevel({ deviceMemory: 4, hardwareConcurrency: 4 })).toBe("full");
  });

  it("?perf=lite e ?perf=full mandam sobre tudo (para testar e para depurar)", () => {
    expect(initialLevel({ override: "lite", deviceMemory: 8 })).toBe("lite");
    expect(initialLevel({ override: "full", saveData: true, deviceMemory: 1 })).toBe("full");
  });

  it("navegador automatizado (testes) mede o computador do teste, não o do cliente: qualidade total", () => {
    expect(initialLevel({ automation: true, deviceMemory: 1 })).toBe("full");
  });
});

describe("levelFromSearch", () => {
  it("lê só ?perf=lite|full", () => {
    expect(levelFromSearch("?perf=lite")).toBe("lite");
    expect(levelFromSearch("?a=1&perf=full")).toBe("full");
    expect(levelFromSearch("?perf=outro")).toBeNull();
    expect(levelFromSearch("")).toBeNull();
  });
});

describe("QUALITY (o que cada nível muda)", () => {
  it("o modo leve usa menos pixels, sem antialias, janela menor de frames e o conjunto pequeno de frames", () => {
    expect(QUALITY.lite.dprCap.desktop).toBeLessThan(QUALITY.full.dprCap.desktop);
    expect(QUALITY.lite.dprCap.mobile).toBeLessThan(QUALITY.full.dprCap.mobile);
    expect(QUALITY.lite.antialias).toBe(false);
    expect(QUALITY.full.antialias).toBe(true);
    expect(QUALITY.lite.windowSize).toBeLessThan(QUALITY.full.windowSize);
    expect(QUALITY.lite.tier).toBe("mobile");
    expect(QUALITY.full.tier).toBeNull(); // nulo: vale o tamanho da tela (pickTier)
  });
});
