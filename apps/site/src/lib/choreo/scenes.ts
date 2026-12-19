import { HERO_SCENES, type HeroScene } from "./hero-timeline";

const ORDER: HeroScene[] = ["hero", "clients", "flow"];

/**
 * A cena ativa do palco do hero para o progresso `p`, dada a cena anterior. Histerese: entre `leave` e `enter` vale a
 * anterior, então rolar para a frente e para trás em cima de um limiar não pisca. Pode pular duas cenas de uma vez
 * (página recarregada no meio, pulo guiado).
 */
export function sceneAt(p: number, previous: HeroScene): HeroScene {
  let i = ORDER.indexOf(previous);
  while (i < ORDER.length - 1 && p >= HERO_SCENES[ORDER[i + 1] as "clients" | "flow"].enter) i++;
  while (i > 0 && p < HERO_SCENES[ORDER[i] as "clients" | "flow"].leave) i--;
  return ORDER[i];
}

export type Video2Scene = "out" | "in";

/** Vídeo final: o texto (sobrancelha, título, apoio e botão) é uma cena só, que entra inteira em `enter` e só sai ao voltar abaixo de `leave`. */
export const VIDEO2_SCENE = { enter: 0.08, leave: 0.04 } as const;

export function video2SceneAt(p: number, previous: Video2Scene): Video2Scene {
  if (previous === "out") return p >= VIDEO2_SCENE.enter ? "in" : "out";
  return p < VIDEO2_SCENE.leave ? "out" : "in";
}
