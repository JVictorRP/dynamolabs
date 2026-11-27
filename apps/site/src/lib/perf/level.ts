import type { Tier } from "../frames/manifest";

/**
 * Dois níveis de qualidade. `full` é o site como foi desenhado; `lite` troca, sem mudar o que a pessoa lê nem o
 * movimento, o que pesa na GPU, na memória e na rede: menos pixels no canvas, sem antialias, o conjunto pequeno de frames,
 * janela menor de frames decodificados, rolagem nativa e sem a decoração que anima sozinha.
 */
export type PerfLevel = "full" | "lite";

export type DeviceSignals = {
  /** `navigator.deviceMemory` (GB, arredondado: 0,25 · 0,5 · 1 · 2 · 4 · 8). Só o Chromium informa. */
  deviceMemory?: number;
  hardwareConcurrency?: number;
  /** `navigator.connection.saveData`: a pessoa pediu economia de dados. */
  saveData?: boolean;
  /** `navigator.connection.effectiveType`. */
  effectiveType?: string;
  /** `?perf=lite|full` na URL (testar e depurar). */
  override?: PerfLevel | null;
  /** Navegador controlado por teste (`navigator.webdriver`): o computador do teste não diz nada sobre o do cliente. */
  automation?: boolean;
};

export const QUALITY = {
  full: { dprCap: { desktop: 2, mobile: 1.5 }, antialias: true, windowSize: 20, tier: null as Tier | null },
  lite: { dprCap: { desktop: 1.25, mobile: 1.25 }, antialias: false, windowSize: 10, tier: "mobile" as Tier | null },
} as const;

/** O que dá para saber do aparelho antes do primeiro quadro. Quem não informa nada (Safari, Firefox) começa em `full`: a medição dos quadros decide depois. */
export function initialLevel(s: DeviceSignals): PerfLevel {
  if (s.override) return s.override;
  if (s.automation) return "full";
  if (s.saveData) return "lite";
  if (s.effectiveType === "slow-2g" || s.effectiveType === "2g" || s.effectiveType === "3g") return "lite";
  if (s.deviceMemory !== undefined && s.deviceMemory <= 2) return "lite";
  if (s.hardwareConcurrency !== undefined && s.hardwareConcurrency <= 2) return "lite";
  return "full";
}

export function levelFromSearch(search: string): PerfLevel | null {
  const value = new URLSearchParams(search).get("perf");
  return value === "lite" || value === "full" ? value : null;
}

type NavigatorWithHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };

export function readSignals(): DeviceSignals {
  const nav = navigator as NavigatorWithHints;
  return {
    deviceMemory: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    override: levelFromSearch(location.search),
    automation: nav.webdriver === true,
  };
}
