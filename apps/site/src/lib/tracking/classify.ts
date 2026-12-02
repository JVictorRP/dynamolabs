import type { TrackParams } from "./datalayer";

export type LinkInfo = {
  href: string;
  /** Valor de `data-cta-id` do link, quando ele é um CTA nomeado. */
  ctaId?: string;
  /** Seção da página onde o link está (ver `sectionOf` em Tracking.tsx). */
  section?: string;
  inLanguageSwitcher?: boolean;
};

export type TrackedClick = { event: string; params: TrackParams };

const WHATSAPP_HOSTS = ["wa.me", "api.whatsapp.com", "web.whatsapp.com", "wa.link", "whatsapp.com"];
const SOCIAL_HOSTS: Record<string, string> = { "instagram.com": "instagram", "linkedin.com": "linkedin" };

function hostOf(href: string): string | undefined {
  try {
    return new URL(href, "https://dynamo.business").hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/**
 * Decide qual evento um clique em link vira, olhando só os dados (testável sem navegador).
 * Ordem: troca de idioma, WhatsApp, e-mail, rede social, CTA nomeado. Qualquer outro link não é rastreado.
 */
export function classifyLink({ href, ctaId, section, inLanguageSwitcher }: LinkInfo): TrackedClick | null {
  if (inLanguageSwitcher) return { event: "language_change", params: { destination: href } };

  if (href.toLowerCase().startsWith("mailto:")) return { event: "email_click", params: { section } };

  const host = hostOf(href);
  if (host && WHATSAPP_HOSTS.includes(host)) return { event: "whatsapp_click", params: { cta_id: ctaId, section } };
  if (host && SOCIAL_HOSTS[host]) return { event: "social_click", params: { network: SOCIAL_HOSTS[host], section } };

  if (ctaId) return { event: "cta_click", params: { cta_id: ctaId, section, destination: href } };
  return null;
}
