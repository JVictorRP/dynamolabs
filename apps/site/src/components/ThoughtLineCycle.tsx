"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import ThoughtLine from "./ui/ThoughtLine";

type Props = { phrases: readonly string[]; intervalMs?: number; fontSize?: number; className?: string; active?: boolean };

/**
 * Linha de "pensamento" decorativa (React Bits, ThoughtLine) que alterna as frases do hero.
 * É textura, não informação: escondida das tecnologias assistivas e parada na primeira frase com "reduzir movimento".
 * Com `active={false}` (o hero já saiu de cena) a animação é desmontada: ela roda para sempre e, sem isso, gastaria CPU
 * e bateria de quem já passou dela. A caixa mantém a altura, então nada se mexe no layout ao sumir ou voltar.
 */
export function ThoughtLineCycle({ phrases, intervalMs = 2800, fontSize = 15, className = "", active = true }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = holder.current;
    if (el && active) el.style.minHeight = `${el.offsetHeight}px`;
  });

  if (phrases.length === 0) return null;
  return (
    <div ref={holder} aria-hidden="true" className={`pointer-events-none select-none font-display ${className}`}>
      {active && <Cycle phrases={phrases} intervalMs={intervalMs} fontSize={fontSize} />}
    </div>
  );
}

/** A animação em si: só existe enquanto está ativa (desmontar zera o índice e o relógio). */
function Cycle({ phrases, intervalMs, fontSize }: { phrases: readonly string[]; intervalMs: number; fontSize: number }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced || phrases.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % phrases.length), intervalMs);
    return () => clearInterval(id);
  }, [reduced, phrases.length, intervalMs]);

  return <ThoughtLine label={phrases[index % phrases.length]} collapsible={false} showTimer={false} fontSize={fontSize} color="rgba(255,255,255,0.78)" glyphColor="#ffb339" />;
}
