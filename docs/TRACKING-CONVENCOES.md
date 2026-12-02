# Tracking de conversão real: ficha de convenções (Fase 1)

Status: rascunho de 2026-11-17. É só documento: nenhum código foi alterado.
Objetivo: medir, a partir dos anúncios da Meta, quais leads realmente fecham contrato com a Dynamo. Primeiro no site da própria Dynamo, depois replicado para clientes.

## 0. Premissas adotadas (troque se alguma estiver errada)

| # | Premissa | Efeito se mudar |
|---|---|---|
| P1 | A LP **ainda não existe** (confirmado em 2026-11-18). Será criada na Fase 2 dentro do `apps/site`, na rota `/lp/...` (pt, `noindex`) | Subdomínio exige cookie em `.dynamo.business` e outro deploy |
| P2 | Os anúncios de WhatsApp usam o número real **+55 27 93618-5998** (confirmado em 2026-11-18, substitui o atual), na mesma WABA do bot | Número fora da WABA do bot quebra o `ctwa_clid` e o `ref` |
| P3 | "Ganho" é marcado manualmente no CRM e `lead.value` = **valor total do contrato** | Mensalidade ou setup mudam o `value` enviado à Meta |
| P4 | O Pixel/dataset, a conta de anúncios, a WABA e o app ficam no mesmo portfólio empresarial | Sem isso a Conversions API de mensagens não liga |

## 1. Os três caminhos do lead

| Canal (`channel`) | Origem | Como a origem chega ao CRM | `source` no CRM |
|---|---|---|---|
| `lp_form` | Anúncio → LP → formulário | UTMs, `fbclid`, `_fbp` e `fbc` num cookie, enviados escondidos no formulário | `meta_ads` |
| `lp_whatsapp` | Anúncio → LP → botão de WhatsApp | O clique grava a origem num endpoint e gera um **código** (`ref`) que vai na mensagem | `meta_ads` |
| `ctwa` | Anúncio click-to-WhatsApp (sem site) | Objeto `referral` do webhook da primeira mensagem (`ctwa_clid`, id do anúncio) | `meta_ads` |
| `site_form` / `site_whatsapp` | Visita orgânica ao site | Mesmo mecanismo, sem `fbclid` | `site` / `whatsapp` |
| `manual` | Indicação, Instagram, etc. | Digitado | `indicacao`, `instagram`, `manual`, `outro` |

Regra: `source` diz de **qual plataforma** veio; `channel` diz **por qual porta** entrou. Os relatórios de anúncio filtram `source = meta_ads` e quebram por `channel`.

## 2. Padrão de UTM e de nomes

### 2.1 Anúncios com destino URL (LP e site)
Parâmetros de URL no nível do anúncio, usando as macros dinâmicas da Meta:

```
utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}&campaign_id={{campaign.id}}&adset_id={{adset.id}}&ad_id={{ad.id}}&placement={{placement}}
```

| Parâmetro | Valor | Observação |
|---|---|---|
| `utm_source` | `meta` | Fixo |
| `utm_medium` | `paid` (anúncio), `organic` (bio, post) | Fixo |
| `utm_campaign` | nome da campanha | Segue o padrão de nomes abaixo |
| `utm_term` | nome do conjunto de anúncios | Reaproveitamos o campo para o público |
| `utm_content` | nome do anúncio | Identifica o criativo |
| `campaign_id`, `adset_id`, `ad_id` | ids numéricos | Chave estável para cruzar com a Marketing API |
| `placement` | posição (Feed, Reels, Stories…) | Opcional |

### 2.2 Anúncios click-to-WhatsApp
Não têm URL. O webhook traz `ctwa_clid`, o id do anúncio (`source_id`), `source_url` e o título. O nome da campanha, do conjunto e do anúncio é obtido depois pelo id, consultando a Marketing API no n8n.

### 2.3 Padrão de nomes (sem acento, minúsculo, `_` entre partes)
- Campanha: `{objetivo}_{destino}_{público}_{AAAAMM}`, ex. `lead_lp_empresas_202611`, `lead_wpp_empresas_202611`. Destino é `lp` ou `wpp`.
- Conjunto: `{público}_{idade/região}_{posicionamento}`, ex. `empresas_sp_adv`.
- Anúncio: `{formato}_{ângulo}_{vN}`, ex. `reels_custo_v1`, `img_prova_v2`.
- Nomes não mudam depois de publicados. Mudou o criativo, cria `v2`.

## 3. Dicionário de eventos (site, via `dataLayer`)

O site faz `dataLayer.push`; o GTM só reage. Eventos novos exigem atualizar esta tabela primeiro.

| Evento (`event`) | Quando dispara | Parâmetros | GA4 | Meta (Pixel) |
|---|---|---|---|---|
| `cta_click` | Clique em botão de CTA | `cta_id`, `section`, `lang` | `cta_click` | custom `CtaClick` |
| `whatsapp_click` | Clique em link de WhatsApp | `ref`, `cta_id`, `page_type` | `whatsapp_click` | `Contact` |
| `form_start` | Primeiro foco no formulário | `form_id`, `page_type` | `form_start` | custom `FormStart` |
| `generate_lead` | Resposta de **sucesso** do envio | `form_id`, `page_type`, `event_id` | `generate_lead` | `Lead` |
| `email_click` | Clique em link `mailto:` | `section` | `email_click` | `Contact` (`content_name: email`) |
| `social_click` | Clique em Instagram ou LinkedIn | `network`, `section` | `social_click` | não envia |
| `language_change` | Clique no seletor de idioma | `destination` | `language_change` | não envia |
| `scroll_depth` | 50% e 90% da página | `percent` | `scroll_depth` (custom, no lugar do `scroll` nativo) | não envia |
| `consent_granted` | Visitante aceita os cookies | (nenhum) | não envia | Só dispara o Pixel base, que esperava o consentimento |
| `page_view` | Navegação | `page_type` (`home`, `lp`, `legal`), `lang` | `page_view` | `PageView` |

Regras:
- `generate_lead` dispara na resposta de sucesso do `/api/public/lead`, nunca no clique de enviar.
- Todo evento que também vai pela Conversions API leva `event_id` igual nos dois lados, para a Meta deduplicar.
- `ref` é o código do WhatsApp (seção 5). Sem `fbclid` ou e-mail no `dataLayer`.

### Eventos que nascem no CRM (camada B, só pela Conversions API)

| Evento | Gatilho | Evento Meta | Dados |
|---|---|---|---|
| Lead qualificado | Etapa muda para **Qualificado** | custom `QualifiedLead` | `fbc`/`fbp` ou `ctwa_clid`, e-mail e telefone com hash SHA-256 |
| Contrato fechado | Etapa muda para uma etapa com `isWon` | `Purchase` | idem, mais `value` (contrato total) e `currency = BRL` |

Cada evento do CRM é enviado **uma vez por lead** (reabrir ou voltar etapa não reenvia). `event_id = lead_<id>_<evento>` e `event_time = momento real da mudança de etapa`.

## 4. Convenção do GTM

- Container Web `dynamo.business`. Versões publicadas com nome: `AAAA-MM-DD descrição curta`.
- Tags: `GA4 - <evento>`, `Meta - <evento>`. Triggers: `CE - <evento>` (custom event). Variáveis: `DLV - <campo>`, `COOKIE - <nome>`, `CONST - <nome>`.
- Pastas: `01 Base`, `02 GA4`, `03 Meta`, `04 Consentimento`.
- Nenhuma tag de anúncio dispara antes do consentimento (Consent Mode v2).

## 5. Identidade e atribuição

### 5.1 Cookie de origem
- Nome `dy_attr`, 1ª parte, `SameSite=Lax`, validade 90 dias. Grava o **último toque com origem paga** e o **primeiro toque**.
- Campos: `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `campaign_id`, `adset_id`, `ad_id`, `fbclid`, `gclid`, `landing_url`, `referrer`, `ts`.
- `fbc` = `fb.1.<ts em ms>.<fbclid>`, mantendo o `fbclid` exatamente como veio (maiúsculas e minúsculas). `fbp` vem do cookie `_fbp` do Pixel.
- Categoria de cookie: marketing. Só é gravado após o aceite. Se o aceite vier na própria página de entrada, lê a URL no momento do aceite.

### 5.2 Ponte do WhatsApp (`lp_whatsapp`)
O site é estático e não tem banco, então:
1. O clique no botão gera um `ref` aleatório de 6 caracteres (sem O/0/I/1).
2. O site faz `sendBeacon` para um endpoint do CRM com `ref` + o conteúdo do `dy_attr`. Não espera a resposta.
3. A mensagem pré-preenchida termina com `(ref K7Q2XM)`.
4. O bot lê o `ref` na primeira mensagem, busca a origem, cria ou atualiza o lead e marca `channel = lp_whatsapp`.
5. Sem `ref` (a pessoa apagou), o lead entra como `whatsapp` sem origem. Aceitamos essa perda.

### 5.3 Ponte do click-to-WhatsApp (`ctwa`)
O bot lê o `referral` da primeira mensagem, grava `ctwa_clid`, `ad_id` e `source_url` no lead e marca `channel = ctwa`.

## 6. Desenho das colunas novas (para a Fase 2, ainda não criadas)

Tabela `lead` (colunas novas, todas opcionais):

| Coluna | Tipo | Para quê |
|---|---|---|
| `channel` | enum (`lp_form`, `lp_whatsapp`, `ctwa`, `site_form`, `site_whatsapp`, `manual`) | Porta de entrada |
| `utm_content`, `utm_term` | texto | Criativo e público |
| `campaign_id`, `adset_id`, `ad_id` | texto | Cruzar com a Marketing API |
| `fbclid`, `fbc`, `fbp`, `gclid`, `ctwa_clid` | texto | Chaves de identidade |
| `landing_url`, `referrer` | texto | Contexto do primeiro toque |
| `wa_ref` | texto | Código do WhatsApp |
| `qualified_at`, `won_at`, `lost_at` | data/hora | `event_time` das conversões e prazo do fechamento |

Tabelas novas:
- `touch` (`ref`, `attribution` jsonb, `created_at`): guarda a origem do clique de WhatsApp até o bot encontrar a mensagem. Expira em 14 dias.
- `conversion_event` (`lead_id`, `event_name`, `event_id`, `status`, `sent_at`, `response`): registra o que foi enviado à Meta. Índice único (`lead_id`, `event_name`) impede duplicidade e dá auditoria.

## 7. A LP de captação (escopo mínimo)

- Rota `/lp/captacao` (pt), `noindex`, sem cabeçalho de navegação do site.
- Um formulário (mesmo endpoint e mesmas proteções) e um botão de WhatsApp com `ref`.
- Mesmo container GTM e mesmo cookie `dy_attr` do site.
- Uma LP por oferta, copiando a rota; o `form_id` diferencia as ofertas nos eventos.

## 8. Riscos e pontos a validar na Fase 4

1. **Atraso do evento.** Ciclo B2B é longo. A Conversions API de site rejeita eventos antigos (a regra de janela é curta); conversões vindas de CRM ou de mensagens têm tratamento próprio. **Validar na documentação atual da Meta** qual `action_source` aceita fechamento tardio antes de montar o fluxo do n8n.
2. **Nomes exatos dos campos** da Conversions API para WhatsApp (`action_source`, canal, `ctwa_clid`, WABA no `user_data`). Conferir na documentação no momento da implementação, não de memória.
3. **Consentimento** reduz o volume do Pixel; a camada do CRM não depende dele, mas depende da base legal dos dados que o lead forneceu.
4. **Marcação manual do "Ganho".** Atraso ou esquecimento distorce o ROAS. Considerar lembrete no CRM.
5. **Deploy manual** no Easypanel: cada mudança do site exige Implantar.

## 9. Critérios de aceite da Fase 1

- [ ] Premissas P1 a P4 confirmadas ou trocadas.
- [ ] IDs recebidos: GTM (`GTM-…`), GA4 (`G-…`), Pixel/dataset.
- [ ] Padrão de UTM e de nomes aprovado.
- [ ] Dicionário de eventos aprovado.
- [ ] Desenho das colunas e tabelas aprovado.
