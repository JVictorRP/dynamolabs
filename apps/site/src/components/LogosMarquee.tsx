import type { CSSProperties } from "react";
import { CLIENT_LOGOS } from "@/content/logos";

const logo = (c: (typeof CLIENT_LOGOS)[number], hidden = false) => (
  <li key={`${c.id}${hidden ? "-copy" : ""}`} aria-hidden={hidden || undefined}>
    <img src={`/logos/${c.id}.png`} alt={hidden ? "" : c.name} width={Math.round((c.w * c.h) / 120)} height={c.h} loading="lazy" decoding="async" style={{ height: c.h }} />
  </li>
);

/**
 * Faixa de logos dos clientes: rolagem contínua (as duas cópias da lista fazem a volta sem emenda) com as bordas
 * esmaecidas. A segunda cópia é escondida de leitores de tela. `running` pausa a animação quando a faixa está fora da tela.
 * Sem movimento ("reduzir movimento"), vira uma grade centralizada com uma cópia só.
 */
export function LogosMarquee({ listLabel, running = true, still = false, style }: { listLabel: string; running?: boolean; still?: boolean; style?: CSSProperties }) {
  if (still) {
    return (
      <ul aria-label={listLabel} className="m-0 flex list-none flex-wrap items-center justify-center gap-x-12 gap-y-8 p-0 [&_img]:block [&_img]:w-auto [&_img]:opacity-70" style={style}>
        {CLIENT_LOGOS.map((c) => logo(c))}
      </ul>
    );
  }
  return (
    <div className="logo-marquee" style={style}>
      <ul aria-label={listLabel} data-running={running} className="logo-track m-0 list-none p-0">
        {CLIENT_LOGOS.map((c) => logo(c))}
        {/* Segunda cópia só para a volta sem emenda (escondida dos leitores de tela). */}
        {CLIENT_LOGOS.map((c) => logo(c, true))}
      </ul>
    </div>
  );
}
