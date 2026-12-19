import { describe, expect, it } from "vitest";
import { sceneAt, video2SceneAt } from "../src/lib/choreo/scenes";

describe("sceneAt (cena ativa do palco do hero, com histerese)", () => {
  it("no começo é o hero, e entre 0,18 e 0,22 vale a cena anterior (sem piscar)", () => {
    expect(sceneAt(0, "hero")).toBe("hero");
    expect(sceneAt(0.21, "hero")).toBe("hero");
    expect(sceneAt(0.21, "clients")).toBe("clients");
  });

  it("passa para os clientes em 0,22 e volta ao hero abaixo de 0,18", () => {
    expect(sceneAt(0.22, "hero")).toBe("clients");
    expect(sceneAt(0.3, "hero")).toBe("clients");
    expect(sceneAt(0.17, "clients")).toBe("hero");
  });

  it("passa para o fluxo em 0,66 e volta aos clientes abaixo de 0,62; entre os dois vale a anterior", () => {
    expect(sceneAt(0.64, "clients")).toBe("clients");
    expect(sceneAt(0.64, "flow")).toBe("flow");
    expect(sceneAt(0.7, "clients")).toBe("flow");
    expect(sceneAt(0.6, "flow")).toBe("clients");
  });

  it("pula duas cenas de uma vez (página recarregada no meio, ou pulo guiado do chat de volta ao topo)", () => {
    expect(sceneAt(0.9, "hero")).toBe("flow");
    expect(sceneAt(0.05, "flow")).toBe("hero");
  });

  it("no fim do palco continua no fluxo", () => {
    expect(sceneAt(1, "flow")).toBe("flow");
  });

  it("rolar para a frente e para trás em cima do limiar não pisca", () => {
    let scene: ReturnType<typeof sceneAt> = "hero";
    const seen: string[] = [];
    for (const p of [0.2, 0.23, 0.2, 0.19, 0.21, 0.22, 0.2, 0.19]) {
      scene = sceneAt(p, scene);
      seen.push(scene);
    }
    expect(seen).toEqual(["hero", "clients", "clients", "clients", "clients", "clients", "clients", "clients"]);
  });
});

describe("video2SceneAt (vídeo final: o texto inteiro entra junto, com histerese)", () => {
  it("fora no começo; dentro a partir de 0,08; ao voltar só sai abaixo de 0,04", () => {
    expect(video2SceneAt(0, "out")).toBe("out");
    expect(video2SceneAt(0.07, "out")).toBe("out");
    expect(video2SceneAt(0.08, "out")).toBe("in");
    expect(video2SceneAt(0.06, "in")).toBe("in");
    expect(video2SceneAt(0.03, "in")).toBe("out");
  });

  it("depois de entrar continua dentro até o fim do palco (inclusive no respiro final)", () => {
    for (const p of [0.5, 0.92, 1]) expect(video2SceneAt(p, "in")).toBe("in");
    expect(video2SceneAt(0.92, "out")).toBe("in"); // página recarregada no meio
  });
});
