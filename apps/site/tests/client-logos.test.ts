import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLIENT_LOGOS } from "../src/content/logos";
import { HERO_SCENES, HERO_TIMELINE as T } from "../src/lib/choreo/hero-timeline";

describe("CLIENT_LOGOS (faixa Quem já atendemos)", () => {
  it("lists every logo received (the twelve brands asked for, plus the two extra pages of the Grupo Vila Porto PDF), each with a white logo file in /public/logos", () => {
    expect(CLIENT_LOGOS.map((c) => c.name)).toEqual([
      "Grupo Vila Porto",
      "Vila Porto",
      "Ville du Vin",
      "Senhora da Penha Transporte e Armazenagem",
      "Vila Porto Vinhos",
      "Oficina de Negócios",
      "Sicoob",
      "Itaú",
      "Vila Porto Vinhos (versão vertical)",
      "Grupo Águia Branca",
      "Mobilli",
      "Inviktus",
      "Velobox",
      "Yamaha",
    ]);
    for (const c of CLIENT_LOGOS) expect(existsSync(new URL(`../public/logos/${c.id}.png`, import.meta.url)), c.id).toBe(true);
  });

  it("has unique ids and sane display sizes", () => {
    expect(new Set(CLIENT_LOGOS.map((c) => c.id)).size).toBe(CLIENT_LOGOS.length);
    for (const c of CLIENT_LOGOS) {
      expect(c.h).toBeGreaterThanOrEqual(28);
      expect(c.h).toBeLessThanOrEqual(68);
    }
  });
});

describe("HERO_SCENES e HERO_TIMELINE (cenas do palco do hero)", () => {
  it("o limiar do fluxo cai dentro da janela do véu que entra, e os véus se encontram sem buraco", () => {
    const { flow } = HERO_SCENES;
    expect(flow.leave).toBeLessThan(flow.enter);
    expect(T.logosIn[0]).toBeLessThanOrEqual(flow.enter);
    expect(flow.enter).toBeLessThanOrEqual(T.logosIn[1]);
    expect(flow.enter).toBeLessThan(T.logosOut[0]);
    expect(T.s2Title[0] - 0.04).toBeLessThanOrEqual(T.logosOut[1]); // o véu do lado direito já entra antes de o véu cheio sair
    expect(T.logosOut[1]).toBeLessThan(T.breather[0]);
    expect(T.heroOut[1]).toBeLessThanOrEqual(T.logosIn[1]);
  });

  it("só há duas cenas: o hero e o fluxo (a faixa de clientes é peça do fluxo)", () => {
    expect(Object.keys(HERO_SCENES)).toEqual(["flow"]);
  });
});
