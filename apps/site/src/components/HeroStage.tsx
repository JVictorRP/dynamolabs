"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { preload } from "react-dom";
import { HERO_LAST_LINE_SCALE, TITLE_SIZE_EM } from "@/content/title-sizes";
import { registerHideText } from "@/lib/choreo/debug-hooks";
import { HERO_PIN_VH, HERO_TIMELINE as T, HERO_VIDEO_SPEED, type HeroScene } from "@/lib/choreo/hero-timeline";
import { sceneAt } from "@/lib/choreo/scenes";
import type { FrameManifest } from "@/lib/frames/manifest";
import { heroLayout, s2Layout, type BlockLayout, type Viewport } from "@/lib/stage/layout";
import { createStage } from "@/lib/stage/create-stage";
import type { StageHandle } from "@/lib/stage/types";
import { pickTier } from "@/lib/frames/tier";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import heroManifest from "../../public/frames/v1/manifest.json";
import { DecoText } from "./DecoText";
import { FlowDiagram } from "./FlowDiagram";
import { KineticTitle } from "./KineticTitle";
import { useCopy, useLang } from "./LocaleProvider";
import { LogosMarquee } from "./LogosMarquee";
import { HeroStatic, LogosStatic, Section2Static } from "./StaticSections";
import { StageShell } from "./StageShell";
import { ThoughtLineLazy } from "./ThoughtLineLazy";

const GAP = 18; // px entre o bloco do título e o texto vizinho

// Véus em função do progresso (--p-hero-s2, 0–1), em CSS puro. O TEXTO não usa isto: entra por cena, por tempo (`.scene-item`).
const P = "var(--p-hero-s2, 0)";
const ramp = (from: number, to: number) => `clamp(0, calc((${P} - ${from}) / ${to - from}), 1)`;
const fall = (from: number, to: number) => `clamp(0, calc((${to} - ${P}) / ${to - from}), 1)`;
/** O véu da cena de clientes entra e sai (a seção 3 chega com o véu dela). */
const LOGOS_VEIL = `calc(${ramp(...T.logosIn)} * ${fall(...T.logosOut)})`;
/** Véu atrás do bloco do hero: some junto com a cena do hero (continua em função do progresso: é fundo, não texto). */
const HERO_OPACITY = fall(...T.heroOut);
const BREATHER = ramp(...T.breather);

const POSTER_VERSION = (heroManifest as { version?: string }).version ?? "";
type Layouts = { vp: Viewport; hero: BlockLayout; s2: BlockLayout };

const style = (s: CSSProperties) => s;

/** Hero + faixa de clientes + controle do fluxo: com "reduzir movimento" entram as versões estáticas, sem palco preso. */
export function HeroStage() {
  const copy = useCopy();
  const reduced = useReducedMotion();
  return reduced ? (
    <>
      <HeroStatic copy={copy} />
      <Section2Static copy={copy} />
      <LogosStatic copy={copy} />
    </>
  ) : (
    <AnimatedHeroStage />
  );
}

function AnimatedHeroStage() {
  // Começa a baixar já no HTML (em paralelo com o JavaScript), em vez de só depois da hidratação.
  preload("/frames/v1/manifest.json", { as: "fetch", crossOrigin: "anonymous" });
  const copy = useCopy();
  const titleSizes = TITLE_SIZE_EM[useLang()]; // medidos na fonte (ver title-sizes.ts): o texto nasce já no lugar certo
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<StageHandle | null>(null);
  const progressRef = useRef(0);
  const activeRef = useRef(true);
  const [vp, setVp] = useState<Viewport | null>(null);
  const [renderer, setRenderer] = useState<StageHandle["renderer"] | null>(null);
  // A linha de "pensamento" decorativa e a faixa de logos só animam enquanto estão visíveis: fora disso rodariam para
  // sempre sem ninguém ver, gastando CPU e bateria.
  const [thoughtsOn, setThoughtsOn] = useState(true);
  const [logosOn, setLogosOn] = useState(false);
  // Cena ativa (hero ou fluxo com a faixa de clientes): o texto de cada uma entra inteiro por tempo quando ela fica ativa. Nasce no hero (HTML do servidor).
  const [scene, setScene] = useState<HeroScene>("hero");
  const sceneRef = useRef<HeroScene>("hero");

  const layouts: Layouts | null = useMemo(
    () => (vp ? { vp, hero: heroLayout(vp, { widthEm: titleSizes.hero.width }), s2: s2Layout(vp, { widthEm: titleSizes.s2.width, heightEm: titleSizes.s2.height }) } : null),
    [vp, titleSizes],
  );

  const onProgress = useCallback((p: number) => {
    progressRef.current = p;
    stageRef.current?.setProgress(p);
    setThoughtsOn(p < T.heroOut[1]);
    setLogosOn(p > T.logosIn[0] - 0.04 && p < T.breather[1]); // a faixa fica na tela até o respiro final (seção 3 também)
    const next = sceneAt(p, sceneRef.current);
    if (next !== sceneRef.current) {
      sceneRef.current = next;
      setScene(next);
    }
  }, []);

  /** Palco longe da tela: solta os frames decodificados (centenas de MB no desktop). */
  const onActiveChange = useCallback((active: boolean) => {
    activeRef.current = active;
    stageRef.current?.setActive(active);
  }, []);

  // Cria o palco com o vídeo em frames (Three.js só é baixado aqui). Os títulos são texto HTML plano, por cima.
  useEffect(() => {
    const canvas = canvasRef.current!;
    let cancelled = false;
    let teardown = () => {};
    (async () => {
      let stage: StageHandle | null = null;
      try {
        const manifest = (await (await fetch("/frames/v1/manifest.json")).json()) as FrameManifest;
        stage = await createStage(canvas, { manifest, tier: pickTier(window.innerWidth, window.innerHeight, manifest.tiers), initialProgress: progressRef.current, videoSpeed: HERO_VIDEO_SPEED });
      } catch {
        // Sem palco (rede, WebGL): o poster e os textos HTML continuam na tela.
      }
      if (cancelled) {
        stage?.dispose();
        return;
      }
      if (!stage) return;
      stageRef.current = stage;
      if (!activeRef.current) stage.setActive(false);
      const dyn = (window.__dynamo ??= { progress: {}, history: [] });
      const live = stage;
      dyn.settle = { ...dyn.settle, "hero-s2": () => live.settled() };
      const unregisterHide = registerHideText((hidden) => {
        rootRef.current?.setAttribute("data-text-hidden", String(hidden));
        live.render();
      });
      setVp({ w: canvas.clientWidth, h: canvas.clientHeight });
      setRenderer(stage.renderer);
      stage.setProgress(progressRef.current);
      teardown = () => {
        unregisterHide();
        live.dispose();
      };
    })();
    return () => {
      cancelled = true;
      teardown();
      stageRef.current = null;
    };
  }, []);

  // Acompanha o tamanho do palco para recalcular o layout.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const observer = new ResizeObserver(() => setVp({ w: canvas.clientWidth, h: canvas.clientHeight }));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const mirrorClass = "absolute m-0 font-display leading-[0.9] font-black tracking-[-0.04em] whitespace-pre text-white uppercase pointer-events-none select-none";

  const hero = layouts?.hero;
  const s2 = layouts?.s2;
  const s2BlockPx = s2 ? titleSizes.s2.height * s2.fontPx : 0;

  return (
    <StageShell id="hero-s2" pinVh={HERO_PIN_VH} onProgress={onProgress} onActiveChange={onActiveChange}>
      <div
        ref={rootRef}
        data-renderer={renderer ?? "loading"}
        data-scene={scene}
        className="hero-vars relative h-full w-full bg-void"
        style={({ "--hero-width-em": titleSizes.hero.width, ...(hero ? { "--hero-fs": `${hero.fontPx}px`, "--hero-left": `${hero.left}px`, "--hero-bottom": `${hero.bottom}px` } : {}) }) as CSSProperties}
      >
        {/* Primeiro frame no HTML: aparece com a página e fica SEMPRE atrás do canvas, que o cobre quando desenha. Nunca o
            escondemos antes disso: esconder deixaria a tela preta enquanto o canvas ainda carrega. */}
        <picture aria-hidden="true">
          <source media="(max-width: 768px) and (orientation: portrait)" srcSet={`/frames/v1/poster-mobile.webp?v=${POSTER_VERSION}`} />
          <img src={`/frames/v1/poster-desktop.webp?v=${POSTER_VERSION}`} alt="" fetchPriority="high" decoding="async" className="hero-poster absolute inset-0 h-full w-full object-cover object-[96%_50%]" />
        </picture>
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />

        {/* Véus pretos (só preto, regra do DS) por cima do vídeo e embaixo do texto. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={style({ background: "radial-gradient(ellipse at 60% 40%, rgba(10,10,10,0) 35%, rgba(10,10,10,0.88) 100%), linear-gradient(180deg, rgba(10,10,10,0.45) 0%, rgba(10,10,10,0) 40%, rgba(10,10,10,0.88) 100%)" })} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={style({ opacity: HERO_OPACITY, background: "radial-gradient(ellipse 75% 62% at 12% 100%, rgba(10,10,10,0.82), rgba(10,10,10,0) 70%)" })} />
        <div aria-hidden="true" data-scrim="logos" className="pointer-events-none absolute inset-0 bg-void" style={style({ opacity: `calc(${LOGOS_VEIL} * 0.6)` })} />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={style({ opacity: ramp(T.s2Title[0] - 0.04, T.s2Title[0] + 0.08), background: "radial-gradient(ellipse 67% 58% at 81% 30%, rgba(10,10,10,0.84) 0%, rgba(10,10,10,0.84) 20%, rgba(10,10,10,0) 90%)" })} />
        {/* Celular: o conteúdo da seção 2 ocupa a metade direita e desce até a faixa de clientes; o véu radial acima não o cobre. Este escurece a metade do texto e o pé da tela. */}
        <div
          aria-hidden="true"
          data-scrim="s2-mobile"
          className="pointer-events-none absolute inset-0 md:hidden"
          style={style({
            opacity: ramp(T.s2Title[0] - 0.04, T.s2Title[0] + 0.08),
            background:
              "linear-gradient(90deg, rgba(10,10,10,0) 18%, rgba(10,10,10,0.92) 50%), linear-gradient(0deg, rgba(10,10,10,0.9) 0%, rgba(10,10,10,0) 24%)",
          })}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-void" style={style({ opacity: `calc(${BREATHER} * 0.92)` })} />

        {/* Hero: bloco no canto inferior esquerdo. O título real fica SEMPRE sr-only (leitores de tela e SEO, nunca se move);
            a cópia visual (aria-hidden) é a que anima letra a letra quando a abertura termina. */}
        <h1 className="sr-only">{copy.hero.title}</h1>
        <div
          aria-hidden="true"
          data-title="hero"
          data-scene-item="hero"
          className={`${mirrorClass} scene-item`}
          style={style({
            left: "var(--hero-left)",
            bottom: "calc(var(--hero-bottom) - 0.177 * var(--hero-fs))", // era 0,2: a base da última linha (agora maior) fica 0,023 em mais alta na caixa
            fontSize: "var(--hero-fs)",
            "--n": 1,
          } as CSSProperties)}
        >
          <KineticTitle text={copy.hero.title} keyword={copy.hero.keyword} className="k-hero" lastLineScale={HERO_LAST_LINE_SCALE} />
        </div>
        <div
          data-copy="hero"
          data-scene-item="hero"
          className="scene-item absolute flex flex-col gap-[10px]"
          style={style({ left: "var(--hero-left)", bottom: `calc(var(--hero-bottom) + ${titleSizes.hero.height} * var(--hero-fs) + ${GAP}px)`, "--n": 0 } as CSSProperties)}
        >
          <ThoughtLineLazy phrases={copy.hero.thoughts} active={thoughtsOn} fontSize={Math.min(17, Math.max(13, (hero?.fontPx ?? 60) * 0.22))} />
          <p className="eyebrow m-0 font-display font-bold text-amber uppercase">{copy.hero.eyebrow}</p>
        </div>
        <DecoText lines={copy.hero.deco} sceneItem="hero" style={style({ left: "var(--hero-left)", top: 104, "--n": 2 } as CSSProperties)} />
        <p
          data-copy="cue"
          data-scene-item="hero"
          className="scene-item absolute m-0 flex items-center gap-3 font-display text-[clamp(10px,1.1vw,14px)] font-medium tracking-[0.22em] text-gray-300 uppercase"
          style={style({ left: "var(--hero-left)", bottom: "max(20px, calc(var(--hero-bottom) * 0.4))", "--n": 3 } as CSSProperties)}
        >
          <span className="inline-block size-[6px] rounded-full bg-teal" />
          {copy.hero.cue}
        </p>

        {/* Faixa "Quem já atendemos", no rodapé da tela. É peça da cena do fluxo: entra e sai junto com o conteúdo do canto superior direito, nunca sozinha. */}
        <section
          id="clientes"
          data-logos
          data-scene-item="flow"
          aria-label={copy.logos.label}
          className="scene-item absolute inset-x-0 bottom-0 border-t border-white/10 pt-[clamp(18px,3svh,32px)] pb-[clamp(24px,5svh,48px)]"
        >
          {/* O fade do respiro final (a faixa some antes de o chat chegar por cima) continua pela rolagem, num elemento interno. */}
          <div style={style({ opacity: `calc(1 - ${BREATHER})` })}>
            <p className="eyebrow m-0 mb-[clamp(16px,3svh,28px)] px-[var(--hero-left)] font-display font-bold text-amber uppercase">{copy.logos.label}</p>
            <LogosMarquee listLabel={copy.logos.listLabel} running={logosOn} />
          </div>
        </section>

        {/* Seção 3: controle do fluxo (título à direita, longe do assunto do vídeo; o fluxo vem logo abaixo dele). */}
        <h2 className="sr-only">{copy.s2.title}</h2>
        {s2 && (
          <div aria-hidden="true" data-title="s2" data-scene-item="flow" className={`${mirrorClass} scene-item`} style={style({ left: s2.left, bottom: s2.bottom - s2.fontPx * 0.2, fontSize: s2.fontPx, "--n": 1 } as CSSProperties)}>
            <KineticTitle text={copy.s2.title} keyword={copy.s2.keyword} className="k-scene" />
          </div>
        )}
        {s2 && (
          <>
            <p id="servicos" data-copy="s2" data-scene-item="flow" className="scene-item eyebrow absolute m-0 font-display font-bold text-amber uppercase" style={style({ left: s2.left, bottom: s2.bottom + s2BlockPx + GAP, maxWidth: layouts!.vp.w - s2.left - layouts!.hero.left, "--n": 0 } as CSSProperties)}>
              {copy.s2.eyebrow}
            </p>
            <FlowDiagram
              flow={copy.s2.flow}
              fontSize={Math.min(26, Math.max(15, s2.fontPx * 0.3))}
              style={style({ left: s2.left, top: layouts!.vp.h - s2.bottom + GAP, width: titleSizes.s2.width * s2.fontPx })}
            />
          </>
        )}
      </div>
    </StageShell>
  );
}
