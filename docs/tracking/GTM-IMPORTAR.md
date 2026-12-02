# Importar o contêiner do GTM e publicar (site da Dynamo)

Arquivo: `docs/tracking/gtm-container-dynamo.json` (gerado por `node apps/site/scripts/build-gtm-container.mjs`; a fonte é `apps/site/scripts/lib/gtm-container.ts`).
IDs: GTM `GTM-TLQH3HLM`, GA4 `G-2S0NL04MN3`, dataset da Meta `1613724193412077`.

**A importação em si não foi testada**: o arquivo foi validado por testes de consistência (todo gatilho, variável e tag referenciado existe), mas só o GTM confirma o formato. Se der erro ao importar, copie a mensagem.

## Ordem (importa)

1. **Importar** (agora, o contêiner está vazio, então não há conflito)
   1. Em [tagmanager.google.com](https://tagmanager.google.com), abra o contêiner `dynamo.business`.
   2. **Administrador > Importar contêiner**.
   3. Escolha o arquivo acima. **Espaço de trabalho:** Existente (`Default Workspace`). **Opção de importação:** **Mesclar**, com "Renomear tags, gatilhos e variáveis conflitantes".
   4. Confirme. Devem aparecer **15 tags, 10 gatilhos e 11 variáveis**, em 3 pastas (`01 Base`, `02 GA4`, `03 Meta`).
   5. **Ainda não clique em Enviar/Publicar.**
2. **Implantar o site** (Easypanel, serviço `site`, botão Implantar). Sem isso o snippet do GTM não existe no ar. Não precisa de variável nova: os IDs estão no código.
3. **Visualizar** (botão Visualizar do GTM, com o endereço `https://dynamo.business`). Confira no Tag Assistant:
   - Aceite o aviso de cookies: `GA4 - Google tag` e `Meta - Pixel base (PageView)` disparam.
   - Clique no botão "Fale conosco" do menu: `GA4 - cta_click` e `Meta - CtaClick (cta_click)`.
   - Clique no link de WhatsApp do rodapé: `GA4 - whatsapp_click` e `Meta - Contact (whatsapp_click)`.
   - Role até o fim: `GA4 - scroll_depth` duas vezes (50 e 90).
   - Comece e envie o formulário: `form_start` e `generate_lead` (GA4 e Meta - Lead).
   - **Recuse** os cookies numa janela anônima: as tags `Meta - …` **não** podem disparar.
4. **Meta**: em Gerenciador de Eventos > conjunto de dados > **Testar eventos**, abra o site com o código de teste e confira `PageView`, `Contact`, `Lead`, `CtaClick`, `FormStart`.
5. **Publicar** o contêiner (Enviar > Publicar), com o nome de versão `AAAA-MM-DD tracking inicial`.

## No GA4 (depois de publicar)

- **Administrador > Eventos**: marque `generate_lead` como **evento principal** (conversão).
- **Administrador > Definições personalizadas > Dimensões personalizadas** (escopo Evento): crie `cta_id`, `section`, `destination`, `network`, `percent`, `form_id`, `page_type`, `lang`. Sem isso os parâmetros chegam, mas não aparecem nos relatórios.

## Conferências de conformidade antes de divulgar

- A **política de privacidade** (`/privacidade`, `/en/privacy`, `/es/privacidad`) agora descreve cookies, Google Analytics, Meta Pixel, o cookie `dy_consent` e como retirar o consentimento. **Leia o texto novo antes do deploy** (ele está como aprovado, mas é novo) e confirme com o jurídico se quiser.
- Os textos do aviso de cookies e do link "Preferências de cookies" em en e es são novos e precisam da sua aprovação, como os demais.
- O rodapé tem o link **Preferências de cookies**: ele reabre o aviso, e "Recusar" apaga os cookies de medição já gravados (`_ga*`, `_gid`, `_fbp`, `_fbc`, `_gcl_*`).
- Sem JavaScript não há aviso de cookies, por isso o `<noscript>` do GTM ficou de fora de propósito (rastrearia sem consentimento).
