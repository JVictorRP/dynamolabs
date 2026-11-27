"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { usePerfLevel } from "@/lib/perf/use-perf-level";
import type { ThoughtLineCycle } from "./ThoughtLineCycle";

const Cycle = dynamic(() => import("./ThoughtLineCycle").then((m) => m.ThoughtLineCycle), { ssr: false });

/**
 * Carrega a linha de pensamento (que traz a biblioteca `motion`) só depois da hidratação: é decoração, e o JavaScript
 * inicial da página tem orçamento (200 KB gzip, `e2e/perf.spec.ts`). Sem JavaScript ela não aparece. No modo leve
 * (aparelho fraco) nem é baixada: é uma animação que nunca para, sem informação nenhuma.
 */
export function ThoughtLineLazy(props: ComponentProps<typeof ThoughtLineCycle>) {
  return usePerfLevel() === "lite" ? null : <Cycle {...props} />;
}
