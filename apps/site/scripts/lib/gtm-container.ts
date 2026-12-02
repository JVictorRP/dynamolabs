/**
 * Monta o JSON de contêiner do Google Tag Manager (formato de "Importar contêiner") com todas as tags, gatilhos e
 * variáveis do site da Dynamo. É a fonte da verdade do contêiner: mudou um evento, mude aqui e gere de novo.
 * Só sintaxe que o Node executa direto (sem enum nem parameter properties), como os outros scripts desta pasta.
 */

type Param = { type: string; key: string; value?: string; list?: { type: string; map: Param[] }[] };

export type GtmEvent = {
  /** Nome do evento que o site publica no dataLayer. */
  name: string;
  /** Parâmetros do dataLayer que viram parâmetros do evento no GA4 (nome igual nos dois lados). */
  params: string[];
  /** Evento do Pixel da Meta, ou nada quando o evento só vai para o GA4. */
  meta?: { kind: "track" | "trackCustom"; name: string; props: Record<string, string>; dedupe?: boolean };
};

/** Dicionário de eventos do site (docs/TRACKING-CONVENCOES.md, seção 3). */
export const EVENTS: GtmEvent[] = [
  { name: "cta_click", params: ["cta_id", "section", "destination", "lang", "page_type"], meta: { kind: "trackCustom", name: "CtaClick", props: { cta_id: "{{DLV - cta_id}}", section: "{{DLV - section}}" } } },
  { name: "whatsapp_click", params: ["cta_id", "section", "lang", "page_type"], meta: { kind: "track", name: "Contact", props: { content_name: "whatsapp", content_category: "{{DLV - section}}" } } },
  { name: "email_click", params: ["section", "lang", "page_type"], meta: { kind: "track", name: "Contact", props: { content_name: "email", content_category: "{{DLV - section}}" } } },
  { name: "social_click", params: ["network", "section", "lang", "page_type"] },
  { name: "language_change", params: ["destination", "lang", "page_type"] },
  { name: "form_start", params: ["form_id", "lang", "page_type"], meta: { kind: "trackCustom", name: "FormStart", props: { form_id: "{{DLV - form_id}}" } } },
  { name: "generate_lead", params: ["form_id", "event_id", "lang", "page_type"], meta: { kind: "track", name: "Lead", props: { content_name: "{{DLV - form_id}}" }, dedupe: true } },
  { name: "scroll_depth", params: ["percent", "lang", "page_type"] },
];

/** Todo parâmetro do dataLayer que algum evento usa ganha uma variável "DLV - nome". */
const DLV_KEYS = [...new Set(EVENTS.flatMap((e) => e.params))].sort();

const ACCOUNT = "0";
const CONTAINER = "0";
const ids = { constants: 1, dlv: 10, pageView: 40, consentGranted: 41, eventTrigger: 50, tag: 100, folder: 200 };

const t = (key: string, value: string): Param => ({ type: "TEMPLATE", key, value });
const eventTriggerOf = (name: string, i: number) => String(ids.eventTrigger + i);

function customEventTrigger(triggerId: string, event: string) {
  return {
    accountId: ACCOUNT,
    containerId: CONTAINER,
    triggerId,
    name: `CE - ${event}`,
    type: "CUSTOM_EVENT",
    customEventFilter: [{ type: "EQUALS", parameter: [t("arg0", "{{_event}}"), t("arg1", event)] }],
  };
}

const NEEDS_AD_STORAGE = { consentStatus: "NEEDED", consentType: { type: "LIST", list: [{ type: "TEMPLATE", value: "ad_storage" }] } };

function metaHtml(event: NonNullable<GtmEvent["meta"]>): string {
  const props = `{${Object.entries(event.props)
    .map(([k, v]) => `${k}:'${v}'`)
    .join(",")}}`;
  const options = event.dedupe ? `,{eventID:'{{DLV - event_id}}'}` : "";
  return `<script>window.fbq&&fbq('${event.kind}','${event.name}',${props}${options});</script>`;
}

/** Código oficial do Pixel da Meta (carrega fbevents.js, inicia o dataset e envia PageView). */
function metaBaseHtml(): string {
  return `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','{{CONST - Meta Dataset ID}}');fbq('track','PageView');</script>`;
}

export function buildContainer({ publicId, ga4Id, metaDatasetId, exportTime }: { publicId: string; ga4Id: string; metaDatasetId: string; exportTime: string }) {
  const folderBase = String(ids.folder);
  const folderGa4 = String(ids.folder + 1);
  const folderMeta = String(ids.folder + 2);

  const variable = [
    { accountId: ACCOUNT, containerId: CONTAINER, variableId: String(ids.constants), name: "CONST - GA4 ID", type: "c", parameter: [t("value", ga4Id)], parentFolderId: folderBase },
    { accountId: ACCOUNT, containerId: CONTAINER, variableId: String(ids.constants + 1), name: "CONST - Meta Dataset ID", type: "c", parameter: [t("value", metaDatasetId)], parentFolderId: folderBase },
    ...DLV_KEYS.map((key, i) => ({
      accountId: ACCOUNT,
      containerId: CONTAINER,
      variableId: String(ids.dlv + i),
      name: `DLV - ${key}`,
      type: "v",
      parameter: [{ type: "INTEGER", key: "dataLayerVersion", value: "2" }, { type: "BOOLEAN", key: "setDefaultValue", value: "false" }, t("name", key)],
      parentFolderId: folderBase,
    })),
  ];

  const trigger = [
    { accountId: ACCOUNT, containerId: CONTAINER, triggerId: String(ids.pageView), name: "PV - Todas as páginas", type: "PAGEVIEW" },
    customEventTrigger(String(ids.consentGranted), "consent_granted"),
    ...EVENTS.map((e, i) => customEventTrigger(eventTriggerOf(e.name, i), e.name)),
  ];

  let tagId = ids.tag;
  const tag = [
    {
      accountId: ACCOUNT,
      containerId: CONTAINER,
      tagId: String(tagId++),
      name: "GA4 - Google tag",
      type: "googtag",
      parameter: [t("tagId", "{{CONST - GA4 ID}}")],
      firingTriggerId: [String(ids.pageView)],
      tagFiringOption: "ONCE_PER_LOAD",
      parentFolderId: folderGa4,
      consentSettings: { consentStatus: "NOT_SET" },
    },
    ...EVENTS.map((e, i) => ({
      accountId: ACCOUNT,
      containerId: CONTAINER,
      tagId: String(tagId++),
      name: `GA4 - ${e.name}`,
      type: "gaawe",
      parameter: [
        { type: "BOOLEAN", key: "sendEcommerceData", value: "false" },
        t("eventName", e.name),
        {
          type: "LIST",
          key: "eventSettingsTable",
          list: e.params.map((p) => ({ type: "MAP", map: [t("parameter", p), t("parameterValue", `{{DLV - ${p}}}`)] })),
        },
        t("measurementIdOverride", "{{CONST - GA4 ID}}"),
      ],
      firingTriggerId: [eventTriggerOf(e.name, i)],
      tagFiringOption: "ONCE_PER_EVENT",
      parentFolderId: folderGa4,
      consentSettings: { consentStatus: "NOT_SET" },
    })),
    {
      accountId: ACCOUNT,
      containerId: CONTAINER,
      tagId: String(tagId++),
      name: "Meta - Pixel base (PageView)",
      type: "html",
      parameter: [t("html", metaBaseHtml()), { type: "BOOLEAN", key: "supportDocumentWrite", value: "false" }],
      // Dispara no carregamento e de novo quando o visitante aceita os cookies (o consentimento negado bloqueia o primeiro disparo).
      firingTriggerId: [String(ids.pageView), String(ids.consentGranted)],
      tagFiringOption: "ONCE_PER_LOAD",
      parentFolderId: folderMeta,
      consentSettings: NEEDS_AD_STORAGE,
    },
    ...EVENTS.flatMap((e, i) =>
      e.meta
        ? [
            {
              accountId: ACCOUNT,
              containerId: CONTAINER,
              tagId: String(tagId++),
              name: `Meta - ${e.meta.name} (${e.name})`,
              type: "html",
              parameter: [t("html", metaHtml(e.meta)), { type: "BOOLEAN", key: "supportDocumentWrite", value: "false" }],
              firingTriggerId: [eventTriggerOf(e.name, i)],
              tagFiringOption: "ONCE_PER_EVENT",
              parentFolderId: folderMeta,
              consentSettings: NEEDS_AD_STORAGE,
            },
          ]
        : [],
    ),
  ];

  const container = { path: `accounts/${ACCOUNT}/containers/${CONTAINER}`, accountId: ACCOUNT, containerId: CONTAINER, name: "dynamo.business", publicId, usageContext: ["WEB"] };

  return {
    exportFormatVersion: 2,
    exportTime,
    containerVersion: {
      path: `accounts/${ACCOUNT}/containers/${CONTAINER}/versions/0`,
      accountId: ACCOUNT,
      containerId: CONTAINER,
      containerVersionId: "0",
      name: "Tracking inicial do site",
      container,
      tag,
      trigger,
      variable,
      folder: [
        { accountId: ACCOUNT, containerId: CONTAINER, folderId: folderBase, name: "01 Base" },
        { accountId: ACCOUNT, containerId: CONTAINER, folderId: folderGa4, name: "02 GA4" },
        { accountId: ACCOUNT, containerId: CONTAINER, folderId: folderMeta, name: "03 Meta" },
      ],
      builtInVariable: [{ accountId: ACCOUNT, containerId: CONTAINER, type: "EVENT", name: "Event" }],
    },
  };
}
