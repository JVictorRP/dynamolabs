# Cenas com entrada por tempo (navegação por scroll)

Data: 2026-12-18. Pedido do João Victor. Escolheu o caminho A depois de ver três opções. Estado: aguardando aprovação.

## Intenção

Hoje cada peça de texto do palco do hero (sobrancelha, título, etapas do fluxo, legenda) entra numa janela de rolagem própria
(`HERO_TIMELINE`, palco de 560vh). Parando no meio, a pessoa vê a seção pela metade; no pulo de uma girada as peças chegam
em momentos diferentes. O João quer que cada seção apareça **inteira e de uma vez**, como no hero do Cityvix (entrada por
tempo, todas as peças juntas). O vídeo continua andando com a rolagem (é a assinatura do site).

## Objetivos

- Em qualquer posição de repouso dentro de uma cena, todo o conteúdo dela está visível e completo.
- Entrar numa cena toca **uma** coreografia de ~0,9 s (todas as peças, de cima para baixo, atraso curto entre elas); sair
  leva ~0,35 s. Não depende da velocidade da rolagem.
- Vale igual para roda de mouse (com pulo), trackpad, teclado e toque (sem pulo): a troca de cena acontece ao cruzar um limiar.
- Rolar para trás refaz a cena anterior do mesmo jeito.

## Não objetivos

- Não mexer nos frames do vídeo nem no tamanho do vídeo (continua `setProgress(p)` com a rolagem).
- Não mexer na conversa do chat (mensagem a mensagem com a rolagem é de propósito, exceção já combinada).
- Não mudar a copy, o layout das peças nem a rolagem guiada (paradas por progresso; só o comprimento do palco muda).

## Anti-objetivo

Texto que depende da velocidade da rolagem, ou duas cenas legíveis ao mesmo tempo (o texto de uma sobreposto ao da outra).

## Abordagens consideradas

- A. Cenas com entrada por tempo (escolhida pelo João).
- B. Alinhar as janelas atuais (rápido, mas ainda depende da velocidade da rolagem).
- C. Estilo Cityvix puro, sem palco preso (perde o vídeo andando com a rolagem).

## Desenho

**Cena ativa = função pura do progresso, com histerese** (`src/lib/choreo/scenes.ts`): `sceneAt(p, anterior)` devolve
`"hero" | "clients" | "flow"`. Limiares (minha escolha, ajustáveis num lugar só):

| Cena | Entra (descendo) | Volta (subindo) |
|------|------------------|-----------------|
| hero | p < 0,22 | p < 0,18 |
| clients | p ≥ 0,22 | p ≥ 0,18 |
| flow | p ≥ 0,66 | p ≥ 0,62 |

Fim do palco: o respiro (véu preto de 0,94 a 1) continua ligado ao progresso (é um fundo, não texto).

**Aplicação**: `HeroStage` guarda a cena ativa em `data-scene` no quadro do palco (um `useState`, atualizado em `onProgress`
só quando muda). Cada peça marca a quais cenas pertence (`data-scene-item="hero"`, `"clients"`, `"flow"`) e a ordem na
coreografia (`--n`). O CSS faz o resto, com `transition` (sem JavaScript por quadro):

- estado padrão: `opacity 0` e `translateY(24px)`, transição de saída de 0,35 s sem atraso;
- quando `data-scene` bate com a peça: `opacity 1`, sem deslocamento, transição de 0,7 s com atraso `250ms + --n * 80ms`.

**Peças por cena**
- hero: sobrancelha, linha de pensamento, título cinético (continua com o `.k-hero`, que toca na abertura), cue de rolagem.
- clients: faixa "Quem já atendemos" com o título dela (hoje já no rodapé; ela continua visível na cena flow, então pertence
  a `clients` **e** `flow`: ao passar de uma para a outra ela não pisca).
- flow: sobrancelha, título (letra a letra, trocando o `.k-scroll` por uma versão por tempo que reinicia ao entrar na cena),
  as três etapas e a legenda, entrando em sequência.

**Véus** (`scrims.ts`, `header-state.ts`): continuam em função do progresso, mas com as janelas deslocadas para casar com os
limiares acima, para o véu não chegar antes ou depois do texto que ele protege.

**Comprimento do palco**: de 560vh para ~320vh (`HERO_PIN_VH`). Com texto por tempo não precisa de rolagem longa só para
revelar; o vídeo passa a andar mais depressa por px de rolagem (no pulo guiado não se nota, ele dura 1,2 s). As paradas
(`WAYPOINT_PROGRESS`) passam a ser o meio de cada cena: hero 0, clients ~0,52, flow ~0,84 (ajustar após ver no navegador).

**Reduzir movimento / sem JavaScript**: inalterado (versões estáticas já existentes).

## Fases

1. Palco do hero (as três cenas). É onde o problema aparece.
2. Vídeo final (`Video2Stage`): título, apoio e botão hoje entram em 0,06, 0,58 e 0,84; passam a uma cena só. Depende de
   investigar o título 3D dele antes (tem rotação em perspectiva e um modo 3D); fica como fase separada.
3. Chat: só a entrada do cartão (texto e celular já estão na tela quando ele chega). Provável que não precise de mudança.

## Testes

- `sceneAt`: limiares, histerese (sem piscar perto do limiar), pular direto de uma cena para outra, ir e voltar.
- Constantes: o pedido de limiares e das paradas continuam consistentes (como em `waypoints.test.ts`).
- e2e (Playwright, ainda não instalado): em cada parada, todas as peças da cena com `opacity` 1 e as das outras 0.

## Em aberto (decisão do construtor)

Valores exatos dos limiares e do atraso entre peças: ajustar vendo no navegador.
