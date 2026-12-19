import { stageAnchorY, type StageBox } from "./anchors";
import { HERO_FLOW_STOP } from "./hero-timeline";
import type { StageId } from "./register-stage";

/**
 * Progresso de cada palco em que a rolagem guiada para (0–1). O hero para duas vezes: no começo e na cena do fluxo (que
 * traz a faixa de clientes junto; não há parada só com a faixa), já com a coreografia terminada (ela leva ~0,6 s e o pulo
 * guiado leva 1,2 s). O chat para duas vezes: na abertura
 * (o texto termina de entrar em 0,10 e a primeira mensagem só chega perto de 0,29) e com a conversa completa (ela termina
 * em 0,92 do palco); entre as duas a rolagem é livre. O vídeo final para com o botão de contato visível (`CTA_PROGRESS`, 0,92).
 */
export const WAYPOINT_PROGRESS = { "hero-s2": [0, HERO_FLOW_STOP], chat: [0.16, 0.9], video2: [0.92] } as const;

const MERGE_PX = 2;
const DEFAULT_TOLERANCE_PX = 12;

/** Posições de rolagem (px do documento, em ordem) em que a rolagem guiada para: uma por seção, mais o rodapé. */
export function buildWaypoints(boxes: Record<StageId, StageBox>, { footerTop, maxScroll }: { footerTop: number; maxScroll: number }): number[] {
  const raw = [
    ...WAYPOINT_PROGRESS["hero-s2"].map((p) => stageAnchorY(boxes["hero-s2"], p)),
    ...WAYPOINT_PROGRESS.chat.map((p) => stageAnchorY(boxes.chat, p)),
    ...WAYPOINT_PROGRESS.video2.map((p) => stageAnchorY(boxes.video2, p)),
    footerTop,
  ].map((y) => Math.min(Math.max(y, 0), maxScroll));
  const sorted = raw.sort((a, b) => a - b);
  return sorted.filter((y, i) => i === 0 || y - sorted[i - 1] >= MERGE_PX);
}

/**
 * A próxima parada na direção da rolagem (+1 para baixo, −1 para cima), ou `null` se não há (ponta da página).
 * Quem já está em cima de uma parada (até `tolerance` px) segue para a vizinha.
 */
export function nextWaypoint(points: number[], y: number, direction: 1 | -1, tolerance = DEFAULT_TOLERANCE_PX): number | null {
  if (direction === 1) return points.find((p) => p > y + tolerance) ?? null;
  return [...points].reverse().find((p) => p < y - tolerance) ?? null;
}

/**
 * Trecho do chat em que a rolagem é livre (a conversa anda com a rolagem, então ali cada pessoa lê no seu ritmo): entre a
 * abertura e a conversa completa. Nas duas pontas a roda ainda leva para a seção vizinha, no sentido de fora.
 */
export function chatFreeRange(box: StageBox): [number, number] {
  return [stageAnchorY(box, WAYPOINT_PROGRESS.chat[0]), stageAnchorY(box, WAYPOINT_PROGRESS.chat[1])];
}

/** `true` se um gesto na direção `direction`, estando em `y`, é rolagem livre (dentro do trecho do chat, e não saindo por uma ponta). */
export function isFreeScroll(range: [number, number], y: number, direction: 1 | -1, tolerance = DEFAULT_TOLERANCE_PX): boolean {
  const [start, end] = range;
  return direction === 1 ? y >= start - tolerance && y < end - tolerance : y > start + tolerance && y <= end + tolerance;
}
