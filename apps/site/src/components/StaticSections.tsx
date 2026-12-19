import type { Copy } from "@/content/copy/index";
import { LogosMarquee } from "./LogosMarquee";
import { ThoughtLineLazy } from "./ThoughtLineLazy";

/**
 * Versão estática (sem scroll animado) das seções: usada com "reduzir movimento" e dentro de <noscript>.
 * Componentes sem hooks: recebem o texto por `copy` (o `<noscript>` é renderizado no servidor, e os palcos de cliente repassam o mesmo). Mostram frames-chave do vídeo e o texto real.
 */
const frameUrl = (id: "v1" | "v2", n: number, tier: "desktop" | "mobile") => `/frames/${id}/${tier}/${String(n).padStart(4, "0")}.webp`;

function Frame({ id, n }: { id: "v1" | "v2"; n: number }) {
  return (
    <picture>
      <source media="(max-width: 768px)" srcSet={frameUrl(id, n, "mobile")} />
      <img src={frameUrl(id, n, "desktop")} alt="" className="absolute inset-0 h-full w-full object-cover" />
    </picture>
  );
}

const SCRIM = "radial-gradient(ellipse at 20% 100%, rgba(10,10,10,0.85), rgba(10,10,10,0) 70%), linear-gradient(180deg, rgba(10,10,10,0.45) 0%, rgba(10,10,10,0) 40%, rgba(10,10,10,0.88) 100%)";
const eyebrow = "eyebrow m-0 font-display font-bold text-amber uppercase";
const title = "m-0 font-display text-[clamp(26px,5.8vw,80px)] leading-[0.9] font-black tracking-[-0.04em] whitespace-pre text-white uppercase";

function DarkSection({ id, n, children, label, anchor }: { id: "v1" | "v2"; n: number; children: React.ReactNode; label: string; anchor?: string }) {
  return (
    <section id={anchor} data-static={label} className="relative flex min-h-svh flex-col justify-end overflow-hidden bg-void px-[5vw] pt-28 pb-16">
      <Frame id={id} n={n} />
      <div aria-hidden="true" className="absolute inset-0" style={{ background: SCRIM }} />
      <div className="relative z-10 flex max-w-4xl flex-col gap-4">{children}</div>
    </section>
  );
}

export function HeroStatic({ copy }: { copy: Copy }) {
  return (
    <DarkSection id="v1" n={1} label="hero">
      <ThoughtLineLazy phrases={copy.hero.thoughts.slice(0, 1)} />
      <p className={eyebrow}>{copy.hero.eyebrow}</p>
      <h1 className={title}>{copy.hero.title}</h1>
    </DarkSection>
  );
}

/** Faixa de clientes sem movimento: grade centralizada, com uma cópia de cada logo. */
export function LogosStatic({ copy }: { copy: Copy }) {
  return (
    <section id="clientes" data-static="logos" className="border-y border-white/10 bg-void px-[5vw] py-16">
      <p className="eyebrow m-0 mb-10 text-center font-display font-bold text-amber uppercase">{copy.logos.label}</p>
      <LogosMarquee listLabel={copy.logos.listLabel} still />
    </section>
  );
}

export function Section2Static({ copy }: { copy: Copy }) {
  return (
    <DarkSection id="v1" n={60} label="section-2" anchor="servicos">
      <p className={eyebrow}>{copy.s2.eyebrow}</p>
      <h2 className={title}>{copy.s2.title}</h2>
      <ol aria-label={copy.s2.flow.label} className="m-0 flex max-w-xl list-none flex-col gap-3 p-0">
        {copy.s2.flow.steps.map((step) => (
          <li key={step.name} className="font-display text-[clamp(16px,1.6vw,24px)] font-light text-mist">
            <strong className="font-bold text-white">{step.name}.</strong> {step.text}
          </li>
        ))}
      </ol>
      <p className="m-0 max-w-xl font-display text-[clamp(14px,1.3vw,20px)] font-light text-gray-300">{copy.s2.flow.caption}</p>
    </DarkSection>
  );
}

export function ChatStatic({ copy }: { copy: Copy }) {
  return (
    <section data-static="chat" className="bg-white px-[5vw] py-24 text-graphite">
      <p className="eyebrow m-0 font-display font-bold text-gray-500 uppercase">{copy.chat.eyebrow}</p>
      <h2 className="mt-3 mb-0 font-display text-[clamp(22px,4.4vw,58px)] leading-[0.9] font-black tracking-[-0.04em] whitespace-pre uppercase">{copy.chat.title}</h2>
      <p className="mt-6 mb-0 max-w-xl font-display text-[clamp(16px,1.6vw,24px)] font-light text-gray-700">{copy.chat.body}</p>
    </section>
  );
}

export function Video2Static({ copy }: { copy: Copy }) {
  return (
    <DarkSection id="v2" n={121} label="video-2">
      <p className={eyebrow}>{copy.video2.eyebrow}</p>
      <h2 className={title}>{copy.video2.title}</h2>
      <p className="m-0 max-w-xl font-display text-[clamp(16px,1.6vw,24px)] font-light text-mist">{copy.video2.support}</p>
      <a
        data-cta
        data-cta-id="video2_contact"
        href="#contato"
        className="mt-4 w-fit rounded-xl bg-teal px-8 py-4 font-label text-xs font-bold tracking-[0.2em] text-graphite uppercase focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        {copy.video2.cta}
      </a>
    </DarkSection>
  );
}
