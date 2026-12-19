import { describe, expect, it } from "vitest";
import { HERO_SCENES, HERO_TIMELINE } from "../src/lib/choreo/hero-timeline";
import { sceneAt } from "../src/lib/choreo/scenes";
import { buildWaypoints, chatFreeRange, isFreeScroll, nextWaypoint, WAYPOINT_PROGRESS } from "../src/lib/choreo/waypoints";

// Três palcos presos, em px do documento (tela de 1000 px; wrapper = sticky 1000 + rolagem):
// hero 0..6600 (curso 5600), chat 5840..10340 (curso 3500, começa 260 antes de o hero acabar), vídeo 2 10080..14080 (curso 3000).
const boxes = {
  "hero-s2": { wrapperTop: 0, wrapperHeight: 6600, stickyHeight: 1000 },
  chat: { wrapperTop: 5840, wrapperHeight: 4500, stickyHeight: 1000 },
  video2: { wrapperTop: 10080, wrapperHeight: 4000, stickyHeight: 1000 },
};

describe("buildWaypoints (as paradas da rolagem guiada)", () => {
  const points = buildWaypoints(boxes, { footerTop: 13500, maxScroll: 14400 });

  it("em ordem: topo, faixa de clientes, controle do fluxo, chat (abertura e conversa completa), vídeo final, rodapé", () => {
    expect(points).toHaveLength(7);
    expect([...points].sort((a, b) => a - b)).toEqual(points);
  });

  it("o topo é a posição 0", () => {
    expect(points[0]).toBe(0);
  });

  it("a faixa de clientes (seção 2) para com todos os logos visíveis: depois de entrar e antes de sair", () => {
    const logos = WAYPOINT_PROGRESS["hero-s2"][1];
    expect(points[1]).toBeCloseTo(logos * 5600, 6);
    expect(logos).toBeGreaterThanOrEqual(HERO_TIMELINE.logosIn[1]);
    expect(logos).toBeLessThanOrEqual(HERO_TIMELINE.logosOut[0]);
  });

  it("o controle do fluxo (seção 3) para dentro da cena do fluxo, com folga depois da troca e antes do respiro final", () => {
    const flow = WAYPOINT_PROGRESS["hero-s2"][2];
    expect(points[2]).toBeCloseTo(flow * 5600, 6);
    expect(flow).toBeGreaterThanOrEqual(HERO_SCENES.flow.enter + 0.1); // a cena já trocou e a coreografia (~0,9 s) já terminou
    expect(flow).toBeLessThan(HERO_TIMELINE.breather[0]); // antes do respiro final
  });

  it("cada parada do hero cai dentro da cena dela: hero, clientes, fluxo (e as paradas são 0, 0,52 e 0,84)", () => {
    expect(WAYPOINT_PROGRESS["hero-s2"]).toEqual([0, 0.52, 0.84]);
    expect(WAYPOINT_PROGRESS["hero-s2"].map((p) => sceneAt(p, "hero"))).toEqual(["hero", "clients", "flow"]);
  });

  it("o chat tem duas paradas: a abertura (título e celular no lugar, antes da primeira mensagem) e a conversa completa", () => {
    const [intro, done] = WAYPOINT_PROGRESS.chat;
    expect(points[3]).toBeCloseTo(5840 + intro * 3500, 6);
    expect(points[4]).toBeCloseTo(5840 + done * 3500, 6);
    expect(intro).toBeGreaterThanOrEqual(0.1); // o texto da seção termina de entrar em 0,10
    expect(intro).toBeLessThan(0.25); // a primeira mensagem entra em ~0,29 (a conversa corre de 0,04 a 0,92)
    expect(done).toBeGreaterThanOrEqual(0.9); // conversa termina em 0,92 do palco do chat
  });

  it("o vídeo final para com o botão de contato visível", () => {
    expect(points[5]).toBeCloseTo(10080 + WAYPOINT_PROGRESS.video2[0] * 3000, 6);
    expect(WAYPOINT_PROGRESS.video2[0]).toBeGreaterThanOrEqual(0.9); // botão de contato inteiro (CTA_PROGRESS)
  });

  it("o rodapé é a última parada, e nenhuma passa do fim da página", () => {
    expect(points[6]).toBe(13500);
    expect(buildWaypoints(boxes, { footerTop: 20000, maxScroll: 14400 }).at(-1)).toBe(14400);
  });

  it("paradas que caem a menos de 2 px uma da outra viram uma só", () => {
    const squeezed = buildWaypoints(boxes, { footerTop: 10080 + WAYPOINT_PROGRESS.video2[0] * 3000 + 1, maxScroll: 14400 });
    expect(squeezed).toHaveLength(6);
  });
});

describe("nextWaypoint", () => {
  const points = [0, 3240, 8190, 11740, 12400];

  it("para frente: a primeira parada que está além da posição atual", () => {
    expect(nextWaypoint(points, 0, 1)).toBe(3240);
    expect(nextWaypoint(points, 100, 1)).toBe(3240);
    expect(nextWaypoint(points, 3240, 1)).toBe(8190);
    expect(nextWaypoint(points, 9000, 1)).toBe(11740);
  });

  it("para trás: a primeira parada que está antes da posição atual", () => {
    expect(nextWaypoint(points, 8190, -1)).toBe(3240);
    expect(nextWaypoint(points, 5000, -1)).toBe(3240);
    expect(nextWaypoint(points, 12400, -1)).toBe(11740);
    expect(nextWaypoint(points, 100, -1)).toBe(0);
  });

  it("quem está parado em cima de uma parada (até 12 px) segue para a vizinha, não para ela mesma", () => {
    expect(nextWaypoint(points, 3236, 1)).toBe(8190);
    expect(nextWaypoint(points, 3250, -1)).toBe(0);
  });

  it("nas pontas não há para onde ir: devolve null (a rolagem segue livre)", () => {
    expect(nextWaypoint(points, 12400, 1)).toBeNull();
    expect(nextWaypoint(points, 13000, 1)).toBeNull();
    expect(nextWaypoint(points, 0, -1)).toBeNull();
    expect(nextWaypoint(points, 4, -1)).toBeNull();
  });

  it("sem paradas, null", () => {
    expect(nextWaypoint([], 100, 1)).toBeNull();
  });
});

describe("rolagem livre dentro do chat", () => {
  const range = chatFreeRange(boxes.chat);

  it("vai da abertura à conversa completa do chat", () => {
    expect(range[0]).toBeCloseTo(5840 + WAYPOINT_PROGRESS.chat[0] * 3500, 6);
    expect(range[1]).toBeCloseTo(5840 + WAYPOINT_PROGRESS.chat[1] * 3500, 6);
  });

  it("no meio do trecho a rolagem é livre nos dois sentidos", () => {
    const mid = (range[0] + range[1]) / 2;
    expect(isFreeScroll(range, mid, 1)).toBe(true);
    expect(isFreeScroll(range, mid, -1)).toBe(true);
  });

  it("na abertura: para baixo é livre (a conversa começa), para cima sai para a seção anterior", () => {
    expect(isFreeScroll(range, range[0], 1)).toBe(true);
    expect(isFreeScroll(range, range[0], -1)).toBe(false);
  });

  it("na conversa completa: para cima é livre, para baixo sai para o vídeo final", () => {
    expect(isFreeScroll(range, range[1], -1)).toBe(true);
    expect(isFreeScroll(range, range[1], 1)).toBe(false);
  });

  it("fora do trecho a roda guia: de cima entra no chat, de baixo volta para o fim dele", () => {
    expect(isFreeScroll(range, range[0] - 500, 1)).toBe(false);
    expect(isFreeScroll(range, range[1] + 500, -1)).toBe(false);
  });
});
