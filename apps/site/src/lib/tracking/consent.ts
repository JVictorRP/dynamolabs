import { CONSENT_COOKIE, CONSENT_MAX_AGE_SECONDS } from "./config";
import { pushEvent } from "./datalayer";

export type Consent = "granted" | "denied";

const SIGNALS = ["ad_storage", "ad_user_data", "ad_personalization", "analytics_storage"] as const;

/** Lê a escolha guardada no cookie. `null` = o visitante ainda não escolheu. */
export function readConsent(cookie: string): Consent | null {
  const match = cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=(granted|denied)`));
  return match ? (match[1] as Consent) : null;
}

/** Evento que reabre o aviso (o link "Preferências de cookies" do rodapé o dispara). */
export const OPEN_CONSENT_EVENT = "dy:consent:open";

/** Reabre o aviso de cookies para o visitante mudar a escolha. */
export function openConsentPreferences(win: Window = window): void {
  win.dispatchEvent(new Event(OPEN_CONSENT_EVENT));
}

/** Cookies das ferramentas de medição (Google Analytics, Pixel da Meta, Google Ads), que a recusa precisa apagar. */
const MEASUREMENT_COOKIE = /^(_ga|_ga_.+|_gid|_gat.*|_fbp|_fbc|_gcl_.+)$/;

/** Apaga os cookies de medição que já estavam no navegador (o GA e o Pixel os gravam no domínio principal). Não toca em mais nenhum. */
export function clearMeasurementCookies(win: Window = window): void {
  const host = win.location.hostname;
  const labels = host.split(".");
  const root = labels.length >= 2 && !/^\d+(\.\d+){3}$/.test(host) ? labels.slice(-2).join(".") : null;
  const domains = ["", host, `.${host}`, ...(root ? [root, `.${root}`] : [])];
  for (const pair of win.document.cookie.split("; ")) {
    const name = pair.split("=")[0];
    if (!MEASUREMENT_COOKIE.test(name)) continue;
    for (const domain of domains) win.document.cookie = `${name}=; Max-Age=0; Path=/${domain ? `; Domain=${domain}` : ""}`;
  }
}

/** Grava a escolha (cookie de primeira parte) e avisa o GTM. Só "granted" libera as tags de anúncio e análise. */
export function saveConsent(value: Consent, win: Window & { dataLayer?: unknown[] } = window): void {
  if (value === "denied") clearMeasurementCookies(win); // mudou de ideia: o que já foi gravado também sai
  const secure = win.location.protocol === "https:" ? "; Secure" : "";
  win.document.cookie = `${CONSENT_COOKIE}=${value}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;

  // O GTM só entende comandos de consentimento empurrados como `arguments` (como faz o gtag), não como array comum.
  const dl = (win.dataLayer ??= []);
  (function gtag(..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    dl.push(arguments);
  })("consent", "update", Object.fromEntries(SIGNALS.map((s) => [s, value])));

  // Tags que esperavam o consentimento (o Pixel) não disparam sozinhas depois: este evento é o gatilho delas.
  pushEvent(value === "granted" ? "consent_granted" : "consent_denied", {}, win);
}
