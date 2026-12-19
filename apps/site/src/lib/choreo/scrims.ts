import { segment } from "../scroll/math";
import { HERO_TIMELINE as T } from "./hero-timeline";

/** Intensidades (0–1) dos véus pretos desenhados entre o vídeo e os títulos. */
export type Scrims = { base: number; hero: number; s2: number; breather: number; leftTop: number };

/** Véu atrás do bloco do hero: cheio até o hero começar a sair, some junto com ele. */
export const heroScrim = (p: number): number => 1 - segment(p, ...T.heroOut);

/** Véu sobre o quadro todo enquanto a faixa de clientes está na tela: entra com ela e sai quando ela sai. */
export const logosScrim = (p: number): number => segment(p, ...T.logosIn) - segment(p, ...T.logosOut);

/** Véu do lado direito, enquanto o controle do fluxo (seção 3) está na tela: entra com o título e fica. */
export const s2Scrim = (p: number): number => segment(p, T.s2Title[0] - 0.04, T.s2Title[0] + 0.08);

/** Respiro: o quadro escurece até quase preto no fim, enquanto o cartão do chat desliza por cima. */
export const breather = (p: number): number => segment(p, ...T.breather);

/** Vídeo 2: véu no canto superior esquerdo (atrás do título), entra em 0–8% e fica. */
export const video2Scrim = (p: number): number => segment(p, 0, 0.08);

/** Vídeo 2: o quadro escurece até preto nos últimos 10%, para o footer entrar sem corte. */
export const video2Breather = (p: number): number => segment(p, 0.9, 1);
