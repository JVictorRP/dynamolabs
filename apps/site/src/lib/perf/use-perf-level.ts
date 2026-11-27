"use client";

import { useSyncExternalStore } from "react";
import { getPerfLevel, subscribePerf } from "./perf";
import type { PerfLevel } from "./level";

/** Nível de qualidade atual (no servidor e na hidratação, `full`). */
export function usePerfLevel(): PerfLevel {
  return useSyncExternalStore(subscribePerf, getPerfLevel, () => "full");
}
