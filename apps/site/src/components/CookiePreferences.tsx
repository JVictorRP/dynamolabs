"use client";

import { openConsentPreferences } from "@/lib/tracking/consent";

/** Link do rodapé que reabre o aviso de cookies: quem aceitou ou recusou pode mudar a escolha quando quiser. */
export function CookiePreferences({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => openConsentPreferences()}
      className="cursor-pointer border-0 bg-transparent p-0 font-display text-xs text-gray-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      {label}
    </button>
  );
}
