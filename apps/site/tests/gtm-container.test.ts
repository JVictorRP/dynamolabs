import { describe, expect, it } from "vitest";
import { buildContainer, EVENTS } from "../scripts/lib/gtm-container";
import { GA4_ID, GTM_ID, META_DATASET_ID } from "../src/lib/tracking/config";

const c = buildContainer({ publicId: GTM_ID, ga4Id: GA4_ID, metaDatasetId: META_DATASET_ID, exportTime: "2026-01-01 00:00:00" }).containerVersion;
const triggerIds = new Set(c.trigger.map((t) => t.triggerId));
const variableNames = new Set(c.variable.map((v) => v.name));
const refs = (s: string) => [...s.matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1]);
const allText = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(allText) : []);

describe("GTM container", () => {
  it("is for this container and carries the real IDs", () => {
    expect(c.container.publicId).toBe(GTM_ID);
    const consts = Object.fromEntries(c.variable.filter((v) => v.type === "c").map((v) => [v.name, v.parameter[0].value]));
    expect(consts).toEqual({ "CONST - GA4 ID": GA4_ID, "CONST - Meta Dataset ID": META_DATASET_ID });
  });

  it("every tag fires on triggers that exist", () => {
    for (const tag of c.tag) {
      expect(tag.firingTriggerId.length, tag.name).toBeGreaterThan(0);
      for (const id of tag.firingTriggerId) expect(triggerIds.has(id), `${tag.name} -> ${id}`).toBe(true);
    }
  });

  it("every {{reference}} is a variable that exists, or the built-in Event", () => {
    for (const text of allText([c.tag, c.trigger])) {
      for (const ref of refs(text)) expect(variableNames.has(ref) || ref === "_event", ref).toBe(true);
    }
  });

  it("ids are unique inside each kind", () => {
    for (const [kind, key] of [["tag", "tagId"], ["trigger", "triggerId"], ["variable", "variableId"]] as const) {
      const ids = (c[kind] as Record<string, string>[]).map((x) => x[key]);
      expect(new Set(ids).size, kind).toBe(ids.length);
    }
    const names = c.tag.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("every site event has a trigger and a GA4 tag; only events with a Meta mapping get a Meta tag", () => {
    for (const e of EVENTS) {
      expect(c.trigger.some((t) => t.name === `CE - ${e.name}`), e.name).toBe(true);
      expect(c.tag.some((t) => t.name === `GA4 - ${e.name}`), e.name).toBe(true);
      expect(c.tag.some((t) => t.name.startsWith("Meta -") && t.name.endsWith(`(${e.name})`)), e.name).toBe(Boolean(e.meta));
    }
  });

  it("every parameter an event sends exists as a DLV variable", () => {
    for (const e of EVENTS) for (const p of e.params) expect(variableNames.has(`DLV - ${p}`), `${e.name}.${p}`).toBe(true);
  });

  it("all Meta tags wait for ad_storage consent; the base tag also re-fires when consent is granted", () => {
    const meta = c.tag.filter((t) => t.name.startsWith("Meta -"));
    expect(meta.length).toBeGreaterThan(1);
    for (const t of meta) expect(t.consentSettings, t.name).toMatchObject({ consentStatus: "NEEDED" });
    const base = meta.find((t) => t.name.includes("Pixel base"))!;
    const granted = c.trigger.find((t) => t.name === "CE - consent_granted")!;
    expect(base.firingTriggerId).toContain(granted.triggerId);
  });

  it("the Lead event is deduplicated with an eventID and carries no personal fields", () => {
    const lead = c.tag.find((t) => t.name === "Meta - Lead (generate_lead)")!;
    const html = lead.parameter.find((p) => p.key === "html")!.value!;
    expect(html).toContain("eventID:'{{DLV - event_id}}'");
    // Nenhum campo digitado no formulário vira variável do dataLayer, logo não chega ao GA4 nem à Meta.
    for (const name of variableNames) expect(name, name).not.toMatch(/^DLV - (e-?mail|phone|telefone|name|nome|message|mensagem)$/i);
  });

  it("the Pixel base code initialises the dataset from the constant and sends PageView", () => {
    const html = c.tag.find((t) => t.name.includes("Pixel base"))!.parameter.find((p) => p.key === "html")!.value!;
    expect(html).toContain("fbq('init','{{CONST - Meta Dataset ID}}')");
    expect(html).toContain("fbq('track','PageView')");
  });

  it("is plain JSON (round-trips) with the import format version", () => {
    const whole = buildContainer({ publicId: GTM_ID, ga4Id: GA4_ID, metaDatasetId: META_DATASET_ID, exportTime: "x" });
    expect(JSON.parse(JSON.stringify(whole))).toEqual(whole);
    expect(whole.exportFormatVersion).toBe(2);
  });
});
