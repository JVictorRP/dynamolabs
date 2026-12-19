import { describe, expect, it } from "vitest";
import { createWheelGuide, type WheelSample } from "../src/lib/choreo/wheel-guide";

const notch = (time: number, deltaY = 100): WheelSample => ({ deltaX: 0, deltaY, deltaMode: 0, ctrlKey: false, time });
const always = (dir: 1 | -1) => dir * 1000; // há sempre uma parada

describe("createWheelGuide (decide, pela roda do mouse, quando pular para a próxima parada)", () => {
  it("um clique isolado da roda pula para a próxima parada, na direção do clique", () => {
    const guide = createWheelGuide();
    expect(guide.handle(notch(1000, 100), always)).toEqual({ action: "jump", direction: 1, target: 1000 });
    const up = createWheelGuide();
    expect(up.handle(notch(1000, -100), always)).toEqual({ action: "jump", direction: -1, target: -1000 });
  });

  it("clique em linhas (Firefox, deltaMode 1) e cliques pequenos também valem", () => {
    expect(createWheelGuide().handle({ deltaX: 0, deltaY: 3, deltaMode: 1, ctrlKey: false, time: 500 }, always).action).toBe("jump");
    expect(createWheelGuide().handle(notch(500, 12), always).action).toBe("jump");
  });

  it("trackpad (fluxo de eventos pequenos a cada ~16 ms, com inércia) é um gesto só: um pulo, e o resto do fluxo é engolido", () => {
    const guide = createWheelGuide();
    let t = 1000;
    const actions = [1, 2, 3, 5, 8, 14, 25, 40, 60, 90, 120, 90, 60, 30, 12, 5, 2, 1].map((d) => guide.handle(notch((t += 16), d), always).action);
    expect(actions[0]).toBe("jump");
    expect(actions.slice(1).every((a) => a === "swallow")).toBe(true);
  });

  it("o primeiro evento minúsculo de um trackpad (1 a 7 px) já pede o pulo, mas ruído abaixo de 1 px não", () => {
    expect(createWheelGuide().handle(notch(1000, 3), always).action).toBe("jump");
    expect(createWheelGuide().handle(notch(1000, 0.4), always).action).toBe("pass");
  });

  it("a inércia do trackpad depois da trava não dispara um segundo pulo, mas um novo gesto depois da pausa sim", () => {
    const guide = createWheelGuide({ lockMs: 1300 });
    let t = 1000;
    guide.handle(notch(t, 4), always);
    for (let i = 0; i < 120; i++) expect(guide.handle(notch((t += 16), 2), always).action).toBe("swallow"); // ~1,9 s de inércia
    expect(guide.handle(notch((t += 400), 4), always).action).toBe("jump");
  });

  it("dentro do trecho livre (resolve devolve null) um gesto inteiro passa, sem pulo nem trava", () => {
    const guide = createWheelGuide();
    let t = 1000;
    const actions = [4, 30, 60, 30, 4].map((d) => guide.handle(notch((t += 16), d), () => null).action);
    expect(actions.every((a) => a === "pass")).toBe(true);
    expect(guide.handle(notch((t += 400), 4), always).action).toBe("jump"); // e na saída o gesto seguinte pula
  });

  it("enquanto a rolagem guiada anda (trava), os cliques seguintes são engolidos", () => {
    const guide = createWheelGuide({ lockMs: 1300 });
    expect(guide.handle(notch(1000), always).action).toBe("jump");
    expect(guide.handle(notch(1300), always).action).toBe("swallow");
    expect(guide.handle(notch(2000), always).action).toBe("swallow");
  });

  it("depois da trava, um novo clique isolado pula de novo (a próxima seção)", () => {
    const guide = createWheelGuide({ lockMs: 1300 });
    guide.handle(notch(1000), always);
    expect(guide.handle(notch(2600), always).action).toBe("jump");
  });

  it("girar a roda sem parar (eventos a menos de 140 ms um do outro) é um gesto só: um pulo, e o resto é engolido mesmo depois da trava", () => {
    const guide = createWheelGuide({ lockMs: 1300 });
    const actions: string[] = [];
    for (let t = 1000; t < 4000; t += 100) actions.push(guide.handle(notch(t), always).action);
    expect(actions.filter((a) => a === "jump")).toHaveLength(1);
    expect(actions.filter((a) => a === "pass")).toHaveLength(0);
  });

  it("depois de uma pausa de 140 ms ou mais começa outro gesto", () => {
    const guide = createWheelGuide({ lockMs: 300 });
    guide.handle(notch(1000), always);
    expect(guide.handle(notch(1500), always).action).toBe("jump");
  });

  it("sem parada na direção (fim ou começo da página) deixa passar: a rolagem livre funciona e nada fica travado", () => {
    const guide = createWheelGuide();
    expect(guide.handle(notch(1000), () => null).action).toBe("pass");
    expect(guide.handle(notch(2000), always).action).toBe("jump");
  });

  it("pinça de zoom (Ctrl) e rolagem horizontal passam direto", () => {
    expect(createWheelGuide().handle({ ...notch(1000), ctrlKey: true }, always).action).toBe("pass");
    expect(createWheelGuide().handle({ deltaX: 100, deltaY: 10, deltaMode: 0, ctrlKey: false, time: 1000 }, always).action).toBe("pass");
  });

  it("cancel() libera a trava (a pessoa usou outra forma de rolar no meio do pulo)", () => {
    const guide = createWheelGuide({ lockMs: 1300 });
    guide.handle(notch(1000), always);
    guide.cancel();
    expect(guide.handle(notch(1500), always).action).toBe("jump");
  });
});
