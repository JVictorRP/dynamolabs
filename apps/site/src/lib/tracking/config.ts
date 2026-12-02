/** IDs públicos do tracking da Dynamo (aparecem no código do navegador de qualquer site; não são segredo). */
export const GTM_ID = "GTM-TLQH3HLM";
export const GA4_ID = "G-2S0NL04MN3";
/** Conjunto de dados (Pixel) da Meta. */
export const META_DATASET_ID = "1613724193412077";

/** Cookie com a escolha do visitante: "granted" ou "denied". Primeira parte, 180 dias. */
export const CONSENT_COOKIE = "dy_consent";
export const CONSENT_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

/**
 * O GTM e o aviso de cookies só existem no site publicado: nem no `next dev` nem nos builds de teste e2e
 * (`NEXT_PUBLIC_E2E=1`), para os testes não carregarem script de terceiros nem terem um aviso cobrindo a tela.
 */
export function trackingEnabled(
  // As duas variáveis são lidas pelo nome: o Next só troca `process.env.NEXT_PUBLIC_X` quando ele aparece assim.
  env: { NODE_ENV?: string; NEXT_PUBLIC_E2E?: string } = { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_E2E: process.env.NEXT_PUBLIC_E2E },
): boolean {
  return env.NODE_ENV === "production" && env.NEXT_PUBLIC_E2E !== "1";
}
