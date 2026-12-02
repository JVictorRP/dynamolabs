import { LANGS, pathFor } from "@/lib/i18n/config";

export type TrackParams = Record<string, string | number | boolean | undefined>;

type DataLayerWindow = Window & { dataLayer?: unknown[] };

/** "legal" para privacidade e termos (em qualquer idioma); o resto é "home". Ao criar a LP, ganha um terceiro valor. */
export function pageTypeFor(pathname: string): "home" | "legal" {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const legal = LANGS.flatMap((lang) => [pathFor(lang, "privacy"), pathFor(lang, "terms")]);
  return legal.includes(clean) ? "legal" : "home";
}

/** Identificador único de um evento. O mesmo valor irá no Pixel e na Conversions API para a Meta deduplicar. */
export function newEventId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Publica um evento no dataLayer do GTM. Acrescenta `lang` e `page_type` a todo evento e descarta valores
 * indefinidos. NUNCA passe nome, e-mail, telefone ou texto digitado pelo visitante: o dataLayer vai para GA4 e Meta.
 */
export function pushEvent(event: string, params: TrackParams = {}, win: DataLayerWindow | undefined = typeof window === "undefined" ? undefined : window): void {
  if (!win) return;
  const defined = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined));
  const lang = win.document.documentElement.lang.slice(0, 2) || undefined;
  (win.dataLayer ??= []).push({ event, ...defined, lang, page_type: pageTypeFor(win.location.pathname) });
}
