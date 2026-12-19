import type { Status } from "@/lib/i18n/config";

type Link = { href: string; label: string };

/** Forma do texto do site. O português é a fonte; en e es precisam ter exatamente esta forma (o `tsc` confere). */
export type Copy = {
  /** "final" só depois que o João Victor aprova o texto deste idioma. */
  status: Status;
  meta: { title: string; description: string };
  skip: string;
  langLabel: string;
  aria: { mainNav: string; footerNav: string; home: string };
  nav: { links: Link[]; cta: Link };
  hero: { eyebrow: string; title: string; keyword: string; cue: string; deco: string[]; /** Frases que o ThoughtLine decorativo alterna acima da sobrancelha. */ thoughts: string[] };
  /** Faixa de logos de clientes logo abaixo do hero. */
  logos: { label: string; listLabel: string };
  s2: {
    eyebrow: string;
    title: string;
    keyword: string;
    /** Controle total do fluxo de aquisição: Marketing, Atendimento e CRM, ligados em sequência. */
    flow: { label: string; steps: { name: string; items: string[]; text: string }[]; caption: string };
  };
  chat: {
    eyebrow: string;
    title: string;
    body: string;
    watermark: string;
    assistant: { name: string; status: string };
    /** `at` = progresso (0 a 1) da seção em que a mensagem chega */
    messages: { from: "user" | "bot"; at: number; time: string; text: string }[];
    cards: { label: string; detail: string; at: number }[];
  };
  video2: { eyebrow: string; title: string; keyword: string; support: string; cta: string };
  footer: { phrase: string; line: string; nav: Link[]; legal: Link[] };
  contact: {
    name: string;
    email: string;
    phone: string;
    message: string;
    submit: string;
    sending: string;
    sent: string;
    whatsapp: string;
    /** Aviso do <noscript> (HTML do servidor): sem JavaScript o formulário não é oferecido. `noscriptOr` precede o link do WhatsApp. */
    noscript: string;
    noscriptOr: string;
    errors: { name: string; email: string; invalid: string; rate: string; network: string; alternative: string };
  };
  /** Aviso de cookies (Consent Mode v2). `accept` e `refuse` têm o mesmo peso visual: recusar é tão fácil quanto aceitar. */
  consent: { label: string; text: string; accept: string; refuse: string; policy: string; preferences: string };
};
