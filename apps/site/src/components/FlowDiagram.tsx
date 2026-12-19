import type { CSSProperties } from "react";
import type { Copy } from "@/content/copy/index";

/**
 * Controle do fluxo de aquisição (seção 3): Marketing → Atendimento → CRM como uma linha do tempo vertical, com um pulso de
 * luz descendo de uma etapa para a próxima (cabe na largura do título, que é estreita). Cada etapa é uma peça da cena do
 * fluxo (`scene-item`, `--n` 2 a 4) e a legenda (`--n` 5) fecha a ideia: tudo conectado e visível para o cliente.
 * Sem estado: renderiza no servidor.
 */
export function FlowDiagram({ flow, fontSize = 18, style }: { flow: Copy["s2"]["flow"]; fontSize?: number; style?: CSSProperties }) {
  const last = flow.steps.length - 1;
  return (
    <div data-flow role="group" aria-label={flow.label} className="absolute font-display text-white" style={{ ...style, fontSize, lineHeight: 1.25 }}>
      <ol className="m-0 list-none p-0">
        {flow.steps.map((step, i) => {
          return (
            <li key={step.name} data-scene-item="flow" className="scene-item grid gap-x-[0.7em]" style={{ gridTemplateColumns: "0.6em 1fr", "--n": 2 + i } as CSSProperties}>
              <div aria-hidden="true" className="flex flex-col items-center pt-[0.3em]">
                <span className="inline-block size-[0.6em] shrink-0 rounded-full bg-teal" />
                {i < last && (
                  <span className="flow-line flow-line--v my-[0.3em] w-px flex-1 bg-white/25">
                    <span className="flow-pulse" style={{ "--n": i } as CSSProperties} />
                  </span>
                )}
              </div>
              <div className={i < last ? "pb-[0.9em]" : ""}>
                <p className="m-0 font-black tracking-[-0.01em] uppercase" style={{ fontSize: "1.1em" }}>
                  <span aria-hidden="true" className="mr-[0.6em] font-label text-[0.55em] font-bold tracking-[0.2em] text-amber tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {step.name}
                </p>
                <p className="m-0 mt-[0.15em] font-light text-gray-300" style={{ fontSize: "0.9em" }} title={step.text}>
                  {step.items.join(" · ")}
                </p>
                <span className="sr-only">{step.text}</span>
              </div>
            </li>
          );
        })}
      </ol>
      <p data-scene-item="flow" className="scene-item m-0 mt-[0.9em] border-t border-white/15 pt-[0.8em] font-light text-gray-300" style={{ fontSize: "0.85em", "--n": 2 + flow.steps.length } as CSSProperties}>
        {flow.caption}
      </p>
    </div>
  );
}
