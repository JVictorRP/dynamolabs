import type { FrameManifest, Tier } from "./manifest";

/**
 * Qual conjunto de frames baixar. Decide pelo LADO MENOR da tela: um celular deitado (844×390) continua sendo um
 * celular e recebe os frames leves (960 px); só telas de desktop (lado menor acima de 768 px) recebem os de 1920 px.
 *
 * Exceção: quando o vídeo mobile é VERTICAL (o v1), ele só vale para tela em pé. Uma janela de desktop baixa
 * (1280×720) ou um tablet deitado tem lado menor ≤ 768 mas é paisagem: recebe o vídeo horizontal.
 */
export function pickTier(width: number, height: number, tiers?: FrameManifest["tiers"]): Tier {
  if (Math.min(width, height) > 768) return "desktop";
  const mobileIsPortrait = tiers !== undefined && tiers.mobile.height > tiers.mobile.width;
  return mobileIsPortrait && width >= height ? "desktop" : "mobile";
}

/**
 * Conjunto de frames de fato usado: o do tamanho de tela (`picked`) ou o que o modo leve força (`forced`, `null` = nada
 * forçado). O modo leve pede os frames mobile, mas um vídeo mobile VERTICAL não pode ir parar numa tela de desktop.
 */
export function resolveTier(picked: Tier, forced: Tier | null, tiers: FrameManifest["tiers"]): Tier {
  if (!forced) return picked;
  const mobileIsPortrait = tiers.mobile.height > tiers.mobile.width;
  return forced === "mobile" && picked === "desktop" && mobileIsPortrait ? "desktop" : forced;
}
