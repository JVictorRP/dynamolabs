import type { Legal } from "./types";

/**
 * Português: política de privacidade e termos de uso aprovados pelo João Victor ("final"). Com "provisional" a página
 * mostra o aviso de texto provisório e o idioma sai do ar.
 */
export const pt: Legal = {
  status: "final",
  back: "Voltar ao início",
  provisionalNotice: "Texto provisório: esta página será substituída pela versão aprovada antes da publicação do site.",
  privacy: {
    title: "Política de privacidade",
    metaTitle: "Política de privacidade · Dynamo",
    paragraphs: [
      "A Dynamo trata os dados que você envia pelo formulário de contato (nome, e-mail, telefone e mensagem) apenas para responder ao seu pedido.",
      "Você pode pedir a exclusão dos seus dados a qualquer momento, escrevendo para o e-mail de contato do site.",
      "Cookies e medição. O site usa o Google Tag Manager para carregar ferramentas de medição. Elas só são ativadas se você aceitar no aviso de cookies: o Google Analytics, para entendermos como o site é usado, e o Pixel da Meta, para medirmos o resultado dos nossos anúncios no Facebook e no Instagram. Essas ferramentas criam cookies (como _ga e _fbp) e recebem informações como as páginas que você visita, os botões em que clica, a origem do acesso (por exemplo, o anúncio em que você clicou), o seu endereço IP e dados do navegador e do aparelho.",
      "Se você recusar, não gravamos cookies de medição nem de anúncio e o Pixel da Meta não é acionado. Em qualquer caso, o site grava um cookie próprio, chamado dy_consent, só para lembrar a sua escolha por 180 dias.",
      "A base legal para a medição é o seu consentimento, que você pode retirar quando quiser em “Preferências de cookies”, no rodapé do site (escolher “Recusar” também apaga os cookies de medição que já estavam no seu navegador). Você também pode apagar os cookies pelas configurações do navegador.",
      "Os dados coletados por essas ferramentas também são tratados pelo Google e pela Meta, segundo as políticas de privacidade de cada uma, e podem ser transferidos para fora do Brasil."
    ],
  },
  terms: {
    title: "Termos de uso",
    metaTitle: "Termos de uso · Dynamo",
    paragraphs: [
      "Este site apresenta os serviços da Dynamo, agência de marketing digital com inteligência artificial e automação.",
      "O conteúdo é informativo e pode ser atualizado sem aviso prévio.",
    ],
  },
};
