// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThoughtLineCycle } from "../src/components/ThoughtLineCycle";

const PHRASES = ["Analisando seu público…", "Criando os anúncios…", "Otimizando a campanha…"];

function mockMotionPreference(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes("reduce"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

const shown = (root: HTMLElement) => PHRASES.filter((p) => root.textContent?.includes(p));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ThoughtLineCycle (decoração do hero)", () => {
  it("começa pela primeira frase e passa para a seguinte a cada intervalo, voltando ao início no fim", () => {
    mockMotionPreference(false);
    const { container } = render(<ThoughtLineCycle phrases={PHRASES} intervalMs={1000} />);
    expect(shown(container)).toEqual([PHRASES[0]]);
    act(() => void vi.advanceTimersByTime(1000));
    expect(shown(container)).toEqual([PHRASES[1]]);
    act(() => void vi.advanceTimersByTime(1000));
    expect(shown(container)).toEqual([PHRASES[2]]);
    act(() => void vi.advanceTimersByTime(1000));
    expect(shown(container)).toEqual([PHRASES[0]]);
  });

  it("com 'reduzir movimento' fica parada na primeira frase", () => {
    mockMotionPreference(true);
    const { container } = render(<ThoughtLineCycle phrases={PHRASES} intervalMs={1000} />);
    act(() => void vi.advanceTimersByTime(5000));
    expect(shown(container)).toEqual([PHRASES[0]]);
  });

  it("é decorativa: escondida das tecnologias assistivas", () => {
    mockMotionPreference(false);
    const { container } = render(<ThoughtLineCycle phrases={PHRASES} />);
    expect((container.firstElementChild as HTMLElement).getAttribute("aria-hidden")).toBe("true");
  });

  it("quando o hero sai de cena (active=false) a animação é desmontada e o relógio para: nada anima para quem já passou dela", () => {
    mockMotionPreference(false);
    const set = vi.spyOn(globalThis, "setInterval");
    const clear = vi.spyOn(globalThis, "clearInterval");
    const { container, rerender } = render(<ThoughtLineCycle phrases={PHRASES} intervalMs={1000} active />);
    expect(shown(container)).toEqual([PHRASES[0]]);
    const ours = set.mock.results[set.mock.calls.findIndex(([, ms]) => ms === 1000)].value;
    rerender(<ThoughtLineCycle phrases={PHRASES} intervalMs={1000} active={false} />);
    expect(shown(container)).toEqual([]);
    expect(clear).toHaveBeenCalledWith(ours); // o relógio das frases parou
    act(() => void vi.advanceTimersByTime(5000));
    expect(shown(container)).toEqual([]);
  });

  it("ao voltar à cena (active=true) a animação reaparece, na primeira frase", () => {
    mockMotionPreference(false);
    const { container, rerender } = render(<ThoughtLineCycle phrases={PHRASES} intervalMs={1000} active />);
    act(() => void vi.advanceTimersByTime(1000));
    expect(shown(container)).toEqual([PHRASES[1]]);
    rerender(<ThoughtLineCycle phrases={PHRASES} intervalMs={1000} active={false} />);
    rerender(<ThoughtLineCycle phrases={PHRASES} intervalMs={1000} active />);
    expect(shown(container)).toEqual([PHRASES[0]]);
  });

  it("sem frases não desenha nada", () => {
    mockMotionPreference(false);
    const { container } = render(<ThoughtLineCycle phrases={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
