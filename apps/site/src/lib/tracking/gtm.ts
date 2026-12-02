import { CONSENT_COOKIE } from "./config";

const SIGNALS = ["ad_storage", "ad_user_data", "ad_personalization", "analytics_storage"] as const;

const state = (value: "granted" | "denied") => `{${SIGNALS.map((s) => `${s}:'${value}'`).join(",")}}`;

/**
 * Script que roda ANTES do GTM: define o consentimento padrão como negado (Consent Mode v2) e, se o visitante já
 * aceitou numa visita anterior, atualiza para concedido antes de qualquer tag disparar. Sem isso o GTM carregaria
 * tags de anúncio antes de saber a escolha.
 */
export function consentBootstrap(): string {
  return [
    "window.dataLayer=window.dataLayer||[];",
    "function gtag(){dataLayer.push(arguments)}",
    `gtag('consent','default',Object.assign(${state("denied")},{wait_for_update:500}));`,
    `try{var m=document.cookie.match(/(?:^|; )${CONSENT_COOKIE}=(granted|denied)/);if(m&&m[1]==='granted')gtag('consent','update',${state("granted")})}catch(e){}`,
  ].join("");
}

/** Carregador oficial do GTM (a parte do <head>). O <noscript> do <body> fica de fora de propósito: sem JavaScript não há como pedir consentimento. */
export function gtmLoader(id: string): string {
  return `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f)})(window,document,'script','dataLayer','${id}');`;
}
