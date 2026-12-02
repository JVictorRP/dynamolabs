import { stageAnchorY, type StageBox } from "./anchors";
import type { StageId } from "./register-stage";

/**
 * Progresso de cada palco em que a rolagem guiada para (0–1). O hero para duas vezes: no começo e com a seção 2 inteira
 * (o título entra até 0,60 e o texto até 0,63; o respiro final começa em 0,92). O chat para duas vezes: na abertura
 * (o texto termina de entrar em 0,10 e a primeira mensagem só chega perto de 0,29) e com a conversa completa (ela termina
 * em 0,92 do palco). O vídeo final para com o botão de contato visível (`CTA_PROGRESS`, 0,92).
 */
export const WAYPOINT_PROGRESS = { "hero-s2": [0, 0.72], chat: [0.16, 0.9], video2: [0.92] } as const;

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
