"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { TITLE_SIZE_EM } from "@/content/title-sizes";
import { registerHideText } from "@/lib/choreo/debug-hooks";
import { scrollToY } from "@/lib/choreo/smooth-scroll";
import { video2Breather, video2Scrim } from "@/lib/choreo/scrims";
import { video2SceneAt, type Video2Scene } from "@/lib/choreo/scenes";
import type { FrameManifest } from "@/lib/frames/manifest";
import { createStage } from "@/lib/stage/create-stage";
import { video2Layout, type Viewport } from "@/lib/stage/layout";
import type { StageHandle } from "@/lib/stage/types";
import { pickTier } from "@/lib/frames/tier";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { STAGE_OVERLAP_VH } from "@/lib/choreo/overlap";
import { KineticTitle } from "./KineticTitle";
import { StageShell } from "./StageShell";
import { useCopy, useLang } from "./LocaleProvider";
import { Video2Static } from "./StaticSections";

const GAP = 18;

/** Progresso em que o CTA já está inteiro e o vídeo no último quadro (o foco por teclado leva o scroll até aqui). */
const CTA_PROGRESS = 0.92;

/**
 * Seção 4: o vídeo do celular (a mensagem chegando) controlado pelo scroll. Texto à esquerda, longe do celular e da
 * notificação; o CTA fecha o palco no canto inferior esquerdo. O texto todo (sobrancelha, título plano, apoio e botão) é
 * uma cena só: entra inteiro, por tempo, quando o palco passa de `VIDEO2_SCENE.enter` (ver scenes.ts).
 */
/** Seção 4: com "reduzir movimento" entra a versão estática (último frame + CTA), sem palco preso. */
export function Video2Stage() {
  const copy = useCopy();
  const reduced = useReducedMotion();
  return reduced ? <Video2Static copy={copy} /> : <AnimatedVideo2Stage />;
}

function AnimatedVideo2Stage() {
  const copy = useCopy();
  const titleSize = TITLE_SIZE_EM[useLang()].video2; // medido como o 3D mede (ver title-sizes.ts): o texto nasce já no lugar certo
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<StageHandle | null>(null);
  const progressRef = useRef(0);
  const activeRef = useRef(true);
  const size = titleSize;
  // O palco só é criado (e só baixa frames) quando a seção está a uma tela de distância: não há por que gastar banda e
  // ~160 MB de bitmaps decodificados com um vídeo que ninguém vai ver já na abertura.
  const [started, setStarted] = useState(false);
  const readyRef = useRef<{ promise: Promise<void>; resolve: () => void } | null>(null);
  if (!readyRef.current) {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => (resolve = r));
    readyRef.current = { promise, resolve };
  }
  const [vp, setVp] = useState<Viewport | null>(null);
  const [renderer, setRenderer] = useState<StageHandle["renderer"] | null>(null);
  const [scene, setScene] = useState<Video2Scene>("out");
  const sceneRef = useRef<Video2Scene>("out");

  const layout = useMemo(() => (vp ? video2Layout(vp, { widthEm: size.width, heightEm: size.height }) : null), [vp, size]);

  const apply = useCallback((p: number) => {
    stageRef.current?.setScrims({ base: 1, hero: 0, s2: 0, breather: video2Breather(p), leftTop: video2Scrim(p) });
  }, []);

  const onProgress = useCallback(
    (p: number) => {
      progressRef.current = p;
      apply(p);
      stageRef.current?.setProgress(p);
      const next = video2SceneAt(p, sceneRef.current);
      if (next !== sceneRef.current) {
        sceneRef.current = next;
        setScene(next);
      }
    },
    [apply],
  );

  /** Palco longe da tela: solta os frames decodificados (centenas de MB no desktop). */
  const onActiveChange = useCallback((active: boolean) => {
    activeRef.current = active;
    stageRef.current?.setActive(active);
  }, []);

  // Início preguiçoso: observa a seção e libera a criação do palco perto da hora.
  useEffect(() => {
    const root = rootRef.current!;
    if (typeof IntersectionObserver === "undefined") {
      setStarted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // Gancho de teste: `settle.video2()` espera a criação do palco (que pode demorar por ser preguiçosa) e o quadro assentar.
  useEffect(() => {
    const dyn = (window.__dynamo ??= { progress: {}, history: [] });
    dyn.settle = {
      ...dyn.settle,
      video2: async () => {
        await readyRef.current!.promise;
        await stageRef.current?.settled();
      },
    };
  }, []);

  useEffect(() => {
    if (!started) return;
    const canvas = canvasRef.current!;
    let cancelled = false;
    let teardown = () => {};
    (async () => {
      let stage: StageHandle | null = null;
      try {
        const manifest = (await (await fetch("/frames/v2/manifest.json")).json()) as FrameManifest;
        stage = await createStage(canvas, { manifest, tier: pickTier(window.innerWidth, window.innerHeight, manifest.tiers), initialProgress: progressRef.current });
      } catch {
        // Sem palco (rede, WebGL): o texto HTML e o CTA continuam na tela.
      }
      if (cancelled) {
        stage?.dispose();
        readyRef.current!.resolve();
        return;
      }
      if (!stage) return void readyRef.current!.resolve();
      stageRef.current = stage;
      if (!activeRef.current) stage.setActive(false);
      const live = stage;
      const unregisterHide = registerHideText((hidden) => {
        rootRef.current?.setAttribute("data-text-hidden", String(hidden));
        apply(progressRef.current);
        live.render();
      });
      setVp({ w: canvas.clientWidth, h: canvas.clientHeight });
      setRenderer(stage.renderer);
      readyRef.current!.resolve();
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
  }, [apply, started]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const observer = new ResizeObserver(() => setVp({ w: canvas.clientWidth, h: canvas.clientHeight }));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  /** Foco por teclado no CTA enquanto o palco está preso: leva o scroll ao fim do palco, onde o botão aparece. */
  const revealCta = () => {
    const wrapper = rootRef.current?.closest<HTMLElement>("[data-stage]");
    const sticky = wrapper?.querySelector<HTMLElement>("[data-sticky]");
    if (!wrapper || !sticky) return;
    const top = wrapper.getBoundingClientRect().top + window.scrollY;
    scrollToY(top + CTA_PROGRESS * (wrapper.offsetHeight - sticky.offsetHeight), { immediate: true });
  };

  const blockPx = layout ? size.height * layout.fontPx : 0;
  const style = (s: CSSProperties) => s;

  return (
    <StageShell id="video2" pinVh={300} onProgress={onProgress} onActiveChange={onActiveChange} overlapVh={STAGE_OVERLAP_VH} zIndex={30}>
      <div ref={rootRef} data-renderer={renderer ?? "loading"} data-scene={scene} className="relative h-full w-full bg-void">
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />

        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={style({ background: "radial-gradient(ellipse 62% 50% at 16% 26%, rgba(10,10,10,0.78), rgba(10,10,10,0) 72%), linear-gradient(180deg, rgba(10,10,10,0.45) 0%, rgba(10,10,10,0) 40%, rgba(10,10,10,0.88) 100%)" })} />

        <h2 className="sr-only">{copy.video2.title}</h2>
        {layout && vp && (
          <>
            <div
              aria-hidden="true"
              data-title="video2"
              data-scene-item="in"
              className="scene-item pointer-events-none absolute m-0 font-display leading-[0.9] font-black tracking-[-0.04em] whitespace-pre text-white uppercase select-none"
              style={style({ left: layout.left, bottom: layout.bottom - layout.fontPx * 0.2, fontSize: layout.fontPx, "--n": 1 } as CSSProperties)}
            >
              <KineticTitle text={copy.video2.title} keyword={copy.video2.keyword} className="k-scene" />
            </div>
            <p data-copy="video2" data-scene-item="in" className="scene-item eyebrow absolute m-0 font-display font-bold text-amber uppercase" style={style({ left: layout.left, bottom: layout.bottom + blockPx + GAP, "--n": 0 } as CSSProperties)}>
              {copy.video2.eyebrow}
            </p>
            <p data-copy="video2" data-scene-item="in" className="scene-item absolute m-0 font-display font-light text-mist" style={style({ left: layout.left, top: vp.h - layout.bottom + GAP, width: size.width * layout.fontPx, fontSize: Math.min(26, Math.max(15, layout.fontPx * 0.26)), lineHeight: 1.3, "--n": 2 } as CSSProperties)}>
              {copy.video2.support}
            </p>
            <a
              data-cta
              data-cta-id="video2_contact"
              data-scene-item="in"
              href="#contato"
              onFocus={revealCta}
              className="scene-item absolute rounded-xl bg-teal px-8 py-4 font-label text-[clamp(10px,1vw,13px)] font-bold tracking-[0.2em] text-graphite uppercase focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              style={style({ left: layout.left, bottom: Math.max(28, vp.h * 0.09), pointerEvents: scene === "in" ? "auto" : "none", "--n": 3 } as CSSProperties)}
            >
              {copy.video2.cta}
            </a>
          </>
        )}
      </div>
    </StageShell>
  );
}
