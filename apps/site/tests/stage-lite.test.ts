// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FrameManifest } from "../src/lib/frames/manifest";
import { resetPerfForTests, setPerfLevel } from "../src/lib/perf/perf";
import { createStage } from "../src/lib/stage/create-stage";

const manifest: FrameManifest = {
  id: "v1",
  frames: 119,
  tiers: { desktop: { width: 1920, height: 1072 }, mobile: { width: 960, height: 536 } },
  pathPattern: "/frames/v1/{tier}/{n}.webp",
  focus: [{ at: 0, x: 0.5, y: 0.5 }],
};

const urls: string[] = [];
const tick = () => new Promise((r) => setTimeout(r, 40));

function canvas(): HTMLCanvasElement {
  const el = document.createElement("canvas");
  Object.defineProperty(el, "clientWidth", { value: 1440 });
  Object.defineProperty(el, "clientHeight", { value: 900 });
  el.getContext = (() => ({ drawImage: vi.fn(), globalAlpha: 1 })) as never;
  return el;
}

beforeEach(() => {
  urls.length = 0;
  resetPerfForTests();
  vi.stubGlobal("fetch", async (url: string) => {
    urls.push(url);
    return { ok: true, blob: async () => new Blob([url]) } as Response;
  });
  vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1, close() {} }) as unknown as ImageBitmap);
  vi.stubGlobal("devicePixelRatio", 2);
});
afterEach(() => {
  vi.unstubAllGlobals();
  resetPerfForTests();
  window.history.replaceState(null, "", "/");
});

describe("createStage e o nível de qualidade", () => {
  it("qualidade total: baixa os frames do tamanho que a tela pediu (desktop)", async () => {
    const stage = await createStage(canvas(), { manifest, tier: "desktop", forceCanvas2d: true });
    await stage.settled();
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.every((u) => u.includes("/desktop/"))).toBe(true);
    stage.dispose();
  });

  it("modo leve (?perf=lite): baixa só os frames pequenos, mesmo numa tela grande, e com a janela menor", async () => {
    window.history.replaceState(null, "", "/?perf=lite");
    const stage = await createStage(canvas(), { manifest, tier: "desktop", forceCanvas2d: true });
    await stage.settled();
    expect(urls.every((u) => u.includes("/mobile/"))).toBe(true);
    expect(new Set(urls).size).toBeLessThanOrEqual(10);
    stage.dispose();
  });

  it("o aparelho é rebaixado com o palco já aberto: os próximos frames vêm do conjunto pequeno", async () => {
    const stage = await createStage(canvas(), { manifest, tier: "desktop", forceCanvas2d: true });
    await stage.settled();
    expect(urls.every((u) => u.includes("/desktop/"))).toBe(true);
    urls.length = 0;
    setPerfLevel("lite", { auto: true });
    stage.setProgress(0.5);
    await tick();
    await stage.settled();
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.every((u) => u.includes("/mobile/"))).toBe(true);
    stage.dispose();
  });

  it("palco longe da tela (setActive false) não baixa nem desenha; ao voltar, desenha de novo sem baixar tudo outra vez", async () => {
    const stage = await createStage(canvas(), { manifest, tier: "desktop", forceCanvas2d: true });
    await stage.settled();
    const downloaded = urls.length;
    stage.setActive(false);
    stage.setProgress(0.9);
    await tick();
    expect(urls.length).toBe(downloaded); // nada novo enquanto está longe
    stage.setActive(true);
    await stage.settled();
    expect(stage.lastDraw?.index).toBe(Math.floor(0.9 * 118));
    stage.dispose();
  });
});
