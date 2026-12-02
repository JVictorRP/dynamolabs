import { describe, expect, it } from "vitest";
import { buildWaypoints, nextWaypoint, WAYPOINT_PROGRESS } from "../src/lib/choreo/waypoints";

// Três palcos presos, em px do documento (tela de 1000 px; wrapper = sticky 1000 + rolagem):
// hero 0..5500 (curso 4500), chat 4740..9240 (curso 3500, começa 260 antes de o hero acabar), vídeo 2 8980..12980 (curso 3000).
const boxes = {
  "hero-s2": { wrapperTop: 0, wrapperHeight: 5500, stickyHeight: 1000 },
  chat: { wrapperTop: 4740, wrapperHeight: 4500, stickyHeight: 1000 },
  video2: { wrapperTop: 8980, wrapperHeight: 4000, stickyHeight: 1000 },
};

describe("buildWaypoints (as paradas da rolagem guiada)", () => {
  const points = buildWaypoints(boxes, { footerTop: 12400, maxScroll: 13300 });

  it("em ordem: topo, seção 2, chat (abertura e conversa completa), vídeo final, rodapé", () => {
    expect(points).toHaveLength(6);
    expect([...points].sort((a, b) => a - b)).toEqual(points);
  });

  it("o topo é a posição 0", () => {
    expect(points[0]).toBe(0);
  });

  it("a seção 2 para onde o texto dela já está inteiro (progresso do hero em WAYPOINT_PROGRESS)", () => {
    expect(points[1]).toBeCloseTo(WAYPOINT_PROGRESS["hero-s2"][1] * 4500, 6);
    expect(WAYPOINT_PROGRESS["hero-s2"][1]).toBeGreaterThanOrEqual(0.63); // depois de o corpo da seção 2 acabar de entrar
    expect(WAYPOINT_PROGRESS["hero-s2"][1]).toBeLessThan(0.92); // antes do respiro final
  });

  it("o chat tem duas paradas: a abertura (título e celular no lugar, antes da primeira mensagem) e a conversa completa", () => {
    const [intro, done] = WAYPOINT_PROGRESS.chat;
    expect(points[2]).toBeCloseTo(4740 + intro * 3500, 6);
    expect(points[3]).toBeCloseTo(4740 + done * 3500, 6);
    expect(intro).toBeGreaterThanOrEqual(0.1); // o texto da seção termina de entrar em 0,10
    expect(intro).toBeLessThan(0.25); // a primeira mensagem entra em ~0,29 (a conversa corre de 0,04 a 0,92)
    expect(done).toBeGreaterThanOrEqual(0.9); // conversa termina em 0,92 do palco do chat
  });

  it("o vídeo final para com o botão de contato visível", () => {
    expect(points[4]).toBeCloseTo(8980 + WAYPOINT_PROGRESS.video2[0] * 3000, 6);
    expect(WAYPOINT_PROGRESS.video2[0]).toBeGreaterThanOrEqual(0.9); // botão de contato inteiro (CTA_PROGRESS)
  });

  it("o rodapé é a última parada, e nenhuma passa do fim da página", () => {
    expect(points[5]).toBe(12400);
    expect(buildWaypoints(boxes, { footerTop: 20000, maxScroll: 13300 }).at(-1)).toBe(13300);
  });

  it("paradas que caem a menos de 2 px uma da outra viram uma só", () => {
    const squeezed = buildWaypoints(boxes, { footerTop: 8980 + WAYPOINT_PROGRESS.video2[0] * 3000 + 1, maxScroll: 13300 });
    expect(squeezed).toHaveLength(5);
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
