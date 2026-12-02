"use client";

import { useEffect } from "react";
import { classifyLink } from "@/lib/tracking/classify";
import { pushEvent } from "@/lib/tracking/datalayer";

/** Em qual parte da página está o elemento: palco com scroll, seção estática, rodapé ou menu. */
function sectionOf(el: Element): string {
  const stage = el.closest("[data-stage]")?.getAttribute("data-stage");
  if (stage) return stage;
  const fixed = el.closest("[data-static]")?.getAttribute("data-static");
  if (fixed) return fixed;
  if (el.closest("footer")) return "footer";
  if (el.closest("header")) return "header";
  return "page";
}

const DEPTHS = [50, 90] as const;

/**
 * Rastreio automático do site: um único ouvinte de cliques (links de WhatsApp, e-mail, redes, CTAs e troca de idioma)
 * e a profundidade de rolagem. Não renderiza nada. Os eventos vão para o dataLayer; quem decide o que sai para
 * GA4 e Meta é o contêiner do GTM. Para rastrear um botão novo, dê a ele `data-cta-id="nome_do_botao"`.
 */
export function Tracking() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link) return;
      const tracked = classifyLink({
        href: link.getAttribute("href") ?? "",
        ctaId: link.getAttribute("data-cta-id") ?? undefined,
        section: sectionOf(link),
        inLanguageSwitcher: Boolean(link.closest("[data-language-switcher]")),
      });
      if (tracked) pushEvent(tracked.event, tracked.params);
    };
    // Captura: vê o clique mesmo se outro código (rolagem suave) o interceptar depois.
    document.addEventListener("click", onClick, true);

    const sent = new Set<number>();
    const onScroll = () => {
      const root = document.documentElement;
      const max = root.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      const percent = (window.scrollY / max) * 100;
      for (const depth of DEPTHS) {
        if (percent >= depth && !sent.has(depth)) {
          sent.add(depth);
          pushEvent("scroll_depth", { percent: depth });
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return null;
}
