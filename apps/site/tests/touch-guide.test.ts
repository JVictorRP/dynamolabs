import { describe, expect, it } from "vitest";
import { createTouchGuide, inRange } from "../src/lib/choreo/touch-guide";

const always = (dir: 1 | -1) => dir * 1000;
const never = () => null;

describe("createTouchGuide (um gesto de dedo no celular pula para a próxima parada)", () => {
  it("o primeiro movimento vertical do gesto pede o pulo, na direção em que a página rola (dedo para cima = descer)", () => {
    const down = createTouchGuide();
    down.start();
    expect(down.move({ deltaX: 0, deltaY: 6, time: 100 }, always)).toEqual({ action: "jump", direction: 1, target: 1000 });
    const up = createTouchGuide();
    up.start();
    expect(up.move({ deltaX: 0, deltaY: -6, time: 100 }, always)).toEqual({ action: "jump", direction: -1, target: -1000 });
  });

  it("o resto do mesmo gesto é engolido (nada de segundo pulo nem rolagem nativa por baixo)", () => {
    const guide = createTouchGuide();
    guide.start();
    guide.move({ deltaX: 0, deltaY: 6, time: 100 }, always);
    for (let t = 116; t < 900; t += 16) expect(guide.move({ deltaX: 0, deltaY: 8, time: t }, always).action).toBe("swallow");
  });

  it("um dedo parado no meio do gesto (pausa longa) não vira outro pulo", () => {
    const guide = createTouchGuide({ lockMs: 1300 });
    guide.start();
    guide.move({ deltaX: 0, deltaY: 6, time: 100 }, always);
    expect(guide.move({ deltaX: 0, deltaY: 6, time: 700 }, always).action).toBe("swallow");
  });

  it("um novo toque durante a trava do pulo também é engolido; depois da trava, vale de novo", () => {
    const guide = createTouchGuide({ lockMs: 1300 });
    guide.start();
    guide.move({ deltaX: 0, deltaY: 6, time: 100 }, always);
    guide.start();
    expect(guide.move({ deltaX: 0, deltaY: 6, time: 600 }, always).action).toBe("swallow");
    guide.start();
    expect(guide.move({ deltaX: 0, deltaY: 6, time: 1500 }, always).action).toBe("jump");
  });

  it("gesto horizontal passa e continua passando o gesto todo, mesmo que ele vire vertical", () => {
    const guide = createTouchGuide();
    guide.start();
    expect(guide.move({ deltaX: 9, deltaY: 2, time: 100 }, always).action).toBe("pass");
    expect(guide.move({ deltaX: 0, deltaY: 20, time: 116 }, always).action).toBe("pass");
  });

  it("sem parada na direção (trecho livre, ponta da página) o gesto inteiro passa e a rolagem é a do navegador", () => {
    const guide = createTouchGuide();
    guide.start();
    expect(guide.move({ deltaX: 0, deltaY: 6, time: 100 }, never).action).toBe("pass");
    expect(guide.move({ deltaX: 0, deltaY: 30, time: 116 }, always).action).toBe("pass");
  });

  it("um movimento zero (toque sem deslocamento) ainda não decide o gesto", () => {
    const guide = createTouchGuide();
    guide.start();
    expect(guide.move({ deltaX: 0, deltaY: 0, time: 100 }, always).action).toBe("pass");
    expect(guide.move({ deltaX: 0, deltaY: 5, time: 116 }, always).action).toBe("jump");
  });
});

describe("inRange (a rolagem guiada por toque só vale dentro do palco do hero e da seção 2)", () => {
  it("is inclusive on both ends", () => {
    expect(inRange([100, 900], 100)).toBe(true);
    expect(inRange([100, 900], 900)).toBe(true);
    expect(inRange([100, 900], 99)).toBe(false);
    expect(inRange([100, 900], 901)).toBe(false);
  });
});
