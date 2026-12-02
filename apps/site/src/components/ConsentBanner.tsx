"use client";

import { useEffect, useState } from "react";
import type { Copy } from "@/content/copy/index";
import { OPEN_CONSENT_EVENT, readConsent, saveConsent, type Consent } from "@/lib/tracking/consent";

const button =
  "min-h-11 min-w-36 rounded-lg border px-6 font-label text-[0.7rem] font-bold tracking-[0.2em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Aviso de cookies. Aparece até o visitante escolher (e de novo se ele pedir em "Preferências de cookies"); a escolha vale 180 dias (cookie `dy_consent`). Os dois botões têm
 * o mesmo tamanho e peso: recusar é tão fácil quanto aceitar. Sem aceite, o GTM não libera tags de anúncio nem análise.
 */
export function ConsentBanner({ copy, privacyHref }: { copy: Copy["consent"]; privacyHref: string }) {
  // Começa oculto: o servidor não sabe a escolha, e mostrar antes de ler o cookie faria o aviso piscar para quem já escolheu.
  const [visible, setVisible] = useState(false);
  useEffect(() => setVisible(readConsent(document.cookie) === null), []);
  // O link "Preferências de cookies" do rodapé reabre o aviso para quem quer mudar a escolha.
  useEffect(() => {
    const open = () => setVisible(true);
    window.addEventListener(OPEN_CONSENT_EVENT, open);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, open);
  }, []);

  if (!visible) return null;

  const choose = (value: Consent) => {
    saveConsent(value);
    setVisible(false);
  };

  return (
    <section aria-label={copy.label} className="fixed inset-x-0 bottom-0 z-[70] border-t border-graphite bg-void px-[5vw] py-5 text-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-10">
        <p className="m-0 font-display text-sm font-light text-mist">
          {copy.text}{" "}
          <a href={privacyHref} className="underline underline-offset-4 hover:text-amber">
            {copy.policy}
          </a>
          .
        </p>
        <div className="flex shrink-0 gap-3">
          <button type="button" onClick={() => choose("denied")} className={`${button} border-white/60 bg-transparent text-white`}>
            {copy.refuse}
          </button>
          <button type="button" onClick={() => choose("granted")} className={`${button} border-teal bg-teal text-graphite`}>
            {copy.accept}
          </button>
        </div>
      </div>
    </section>
  );
}
