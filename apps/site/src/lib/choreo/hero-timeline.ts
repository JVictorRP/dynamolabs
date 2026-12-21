/**
 * Palco do hero (progresso 0–1 do palco `hero-s2`): duas cenas (hero, fluxo com a faixa de clientes), cada uma com todo o conteúdo entrando junto POR TEMPO
 * (ver `scenes.ts` e as classes `.scene-item` em globals.css). O progresso só decide QUANDO a cena troca (`HERO_SCENES`) e
 * move o vídeo e os véus pretos (`HERO_TIMELINE`, janelas contínuas, são fundo e não texto). Mudar um tempo = mudar aqui.
 */
export const HERO_PIN_VH = 320;

/**
 * Limiar de troca de cena. `enter` vale ao rolar para a frente, `leave` ao voltar (a folga entre os dois evita piscar).
 * Só há duas cenas: o hero e o fluxo. A faixa de clientes é peça da cena do fluxo (entra e sai junto com o conteúdo do canto
 * superior direito), então ela nunca aparece sozinha.
 */
export const HERO_SCENES = {
  flow: { enter: 0.22, leave: 0.18 },
} as const;

export type HeroScene = "hero" | "flow";

/** Janelas contínuas (véus, respiro e menu), alinhadas aos limiares acima. */
export const HERO_TIMELINE = {
  /** Véu atrás do hero: some enquanto a cena dos clientes chega. */
  heroOut: [0.16, 0.26],
  /** Véu da cena de clientes: entra e sai. */
  logosIn: [0.18, 0.28],
  logosOut: [0.58, 0.68],
  /** Véu do lado direito da cena do fluxo (a janela começa 0,04 antes). */
  s2Title: [0.64, 0.72],
  /** Respiro final: escurece até quase preto enquanto o cartão do chat desliza por cima. */
  breather: [0.94, 1],
} as const;

/** Progresso do palco `hero-s2` em que a rolagem guiada para na cena do fluxo (com a faixa de clientes já dentro). Os links Serviços e Clientes do menu caem aqui. */
export const HERO_FLOW_STOP = 0.84;

/**
 * Velocidade do vídeo do hero por conjunto de frames. No celular o vídeo vertical passa na metade da rolagem do desktop:
 * termina em 0,5 do palco (a cena do fluxo já está na tela) e segura o último frame até o fim.
 */
export const HERO_VIDEO_SPEED = { mobile: 2 } as const;
