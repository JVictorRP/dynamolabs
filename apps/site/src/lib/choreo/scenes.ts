import { HERO_SCENES, type HeroScene } from "./hero-timeline";

/**
 * A cena ativa do palco do hero para o progresso `p`, dada a cena anterior. Histerese: entre `leave` e `enter` vale a
 * anterior, então rolar para a frente e para trás em cima do limiar não pisca.
 */
export function sceneAt(p: number, previous: HeroScene): HeroScene {
  if (previous === "hero") return p >= HERO_SCENES.flow.enter ? "flow" : "hero";
  return p < HERO_SCENES.flow.leave ? "hero" : "flow";
}

export type Video2Scene = "out" | "in";

/** Vídeo final: o texto (sobrancelha, título, apoio e botão) é uma cena só, que entra inteira em `enter` e só sai ao voltar abaixo de `leave`. */
export const VIDEO2_SCENE = { enter: 0.08, leave: 0.04 } as const;

export function video2SceneAt(p: number, previous: Video2Scene): Video2Scene {
  if (previous === "out") return p >= VIDEO2_SCENE.enter ? "in" : "out";
  return p < VIDEO2_SCENE.leave ? "out" : "in";
}
