// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPerfLevel, resetPerfForTests, setPerfLevel, subscribePerf } from "../src/lib/perf/perf";

beforeEach(() => {
  resetPerfForTests();
  document.documentElement.removeAttribute("data-perf");
});
afterEach(() => resetPerfForTests());

describe("estado do nível de desempenho", () => {
  it("sem sinais de aparelho fraco começa em 'full' e marca o <html>", () => {
    expect(getPerfLevel()).toBe("full");
    expect(document.documentElement.dataset.perf).toBe("full");
  });

  it("?perf=lite na URL começa em 'lite'", () => {
    window.history.replaceState(null, "", "/?perf=lite");
    expect(getPerfLevel()).toBe("lite");
    expect(document.documentElement.dataset.perf).toBe("lite");
    window.history.replaceState(null, "", "/");
  });

  it("setPerfLevel muda, marca o <html> e avisa quem assinou, uma vez por mudança", () => {
    const seen = vi.fn();
    getPerfLevel();
    const off = subscribePerf(seen);
    setPerfLevel("lite");
    setPerfLevel("lite");
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenCalledWith("lite");
    expect(document.documentElement.dataset.perf).toBe("lite");
    off();
    setPerfLevel("full");
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("o rebaixamento automático nunca volta sozinho para 'full' (evita ficar alternando)", () => {
    getPerfLevel();
    setPerfLevel("lite");
    setPerfLevel("full", { auto: true });
    expect(getPerfLevel()).toBe("lite");
  });
});
