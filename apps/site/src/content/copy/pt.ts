import type { Copy } from "./types";

/**
 * Português (padrão). `status: "final"` desde a aprovação do João Victor (volte a "provisional" para tirar o idioma do ar).
 */
export const pt: Copy = {
  status: "final",
  meta: { title: "Dynamo | Marketing digital com IA e automação", description: "Agência de marketing digital com IA e automação: tráfego pago, criativo, site e sistemas, com a qualidade e o dinamismo da inteligência artificial." },
  skip: "Pular para o conteúdo",
  langLabel: "Idioma",
  aria: { mainNav: "Principal", footerNav: "Rodapé", home: "Dynamo, início" },
  nav: {
    links: [
      { href: "#servicos", label: "Serviços" },
      { href: "#clientes", label: "Clientes" },
    ],
    cta: { href: "#contato", label: "Fale conosco" },
  },
  hero: {
    eyebrow: "AGÊNCIA DE MARKETING DIGITAL",
    title: "MARKETING COM\nIA QUE VENDE",
    keyword: "VENDE",
    cue: "ROLE PARA EXPLORAR",
    deco: ["AUTOMAÇÃO SEM PAUSA", "CRIATIVO EM ESCALA"],
    thoughts: ["Analisando seu público…", "Criando os anúncios…", "Otimizando a campanha…"],
  },
  logos: { label: "QUEM JÁ ATENDEMOS", listLabel: "Marcas que já atendemos" },
  s2: {
    eyebrow: "VOCÊ NO CONTROLE DO FLUXO DE CLIENTES",
    title: "IA FAZ\nO TRABALHO\nPESADO",
    keyword: "PESADO",
    flow: {
      label: "Fluxo de aquisição de clientes",
      steps: [
        { name: "Marketing", items: ["Criativo", "Ads", "Performance"], text: "Criativo, anúncios e performance trazendo o cliente certo." },
        { name: "Atendimento", items: ["Chatbot com IA", "WhatsApp 24h"], text: "O chatbot responde, qualifica e agenda na hora." },
        { name: "CRM", items: ["Leads", "Funil", "Vendas"], text: "Cada lead organizado, do primeiro contato ao fechamento." },
      ],
      caption: "Do anúncio ao fechamento, tudo conectado e visível para você em um só lugar.",
    },
  },
  chat: {
    eyebrow: "ATENDIMENTO COM IA",
    title: "CLIENTES\nCHEGANDO,\nVOCÊ NO\nCONTROLE TOTAL",
    body: "Seu cliente escreve às 22h. O assistente responde, qualifica e agenda, sem fila e sem espera.",
    watermark: "24H",
    assistant: { name: "Assistente Dynamo", status: "online agora" },
    // `at` = progresso (0–1) da seção em que a mensagem chega
    messages: [
      { from: "user" as const, at: 0.28, time: "22:14", text: "Oi! Vocês têm horário na quinta?" },
      { from: "bot" as const, at: 0.4, time: "22:14", text: "Oi, tudo bem? Aqui é o assistente da Dynamo. Temos quinta às 10h e às 15h. Qual prefere?" },
      { from: "user" as const, at: 0.54, time: "22:15", text: "15h, por favor." },
      { from: "bot" as const, at: 0.66, time: "22:15", text: "Agendado! Quinta, às 15h. Envio a confirmação por aqui." },
      { from: "user" as const, at: 0.8, time: "22:16", text: "Perfeito, valeu!" },
    ],
    cards: [
      { label: "NOVO LEAD", detail: "Cliente, 22:14", at: 0.28 },
      { label: "AGENDADO", detail: "Quinta, 15h", at: 0.66 },
    ],
  },
  video2: {
    eyebrow: "A MENSAGEM CHEGOU",
    title: "SEU PRÓXIMO\nCLIENTE JÁ\nCHEGOU",
    keyword: "CHEGOU",
    support: "Quem responde primeiro, fecha. A Dynamo coloca a resposta no ar em segundos.",
    cta: "FALE COM A DYNAMO",
  },
  footer: {
    phrase: "VAMOS\nCONVERSAR?",
    line: "DYNAMO LABS · MARKETING COM IA E AUTOMAÇÃO",
    nav: [
      { href: "#servicos", label: "Serviços" },
      { href: "#clientes", label: "Clientes" },
      { href: "#top", label: "Início" },
    ],
    legal: [
      { href: "/privacidade", label: "Política de privacidade" },
      { href: "/termos", label: "Termos de uso" },
    ],
  },
  contact: {
    name: "Nome",
    email: "E-mail",
    phone: "WhatsApp ou telefone (opcional)",
    message: "Como podemos ajudar? (opcional)",
    submit: "Enviar",
    sending: "Enviando…",
    sent: "Recebemos sua mensagem. Respondemos em breve.",
    whatsapp: "WhatsApp",
    noscript: "Para enviar a mensagem por aqui, ative o JavaScript do navegador",
    noscriptOr: "ou fale pelo",
    errors: {
      name: "Diga seu nome.",
      email: "Confira o e-mail digitado.",
      invalid: "Confira os dados e tente de novo.",
      rate: "Muitas tentativas. Aguarde alguns minutos.",
      network: "Não foi possível enviar agora. Tente de novo em instantes.",
      alternative: "Se preferir, fale pelo",
    },
  },
  consent: {
    label: "Aviso de cookies",
    text: "Usamos cookies para entender como o site é usado e medir a eficácia dos nossos anúncios. Você escolhe se permite.",
    accept: "Aceitar",
    refuse: "Recusar",
    policy: "Política de privacidade",
    preferences: "Preferências de cookies",
  },
};
