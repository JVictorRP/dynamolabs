import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { schema, type Db } from "@dynamo/db";
import { createTestDb, seedOrg } from "@dynamo/db/testing";
import { updateConfig } from "../src/config";
import { recordIncoming } from "../src/conversations";
import { incoming } from "./helpers/db";

let db: Db;
let close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await createTestDb()));
afterAll(() => close());

const leadsOf = (org: string) => db.select().from(schema.lead).where(eq(schema.lead.organizationId, org));
const eventsOf = (leadId: string) => db.select().from(schema.leadEvent).where(eq(schema.leadEvent.leadId, leadId));
const conversation = async (id: string) => (await db.select().from(schema.conversation).where(eq(schema.conversation.id, id)))[0];

describe("a customer becomes a lead as soon as the first message arrives", () => {
  it("creates the lead in the first stage with the WhatsApp name and phone, records 'criado', and links the conversation", async () => {
    const org = await seedOrg(db, "LeadNaPrimeira");
    const { conversationId } = await recordIncoming(db, org, incoming({ waId: "5527988887777", contactName: "Ana Souza" }));

    const leads = await leadsOf(org);
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({ name: "Ana Souza", phone: "5527988887777", source: "whatsapp", externalId: "5527988887777" });
    const [stage] = await db.select().from(schema.pipelineStage).where(eq(schema.pipelineStage.id, leads[0].stageId!));
    expect(stage).toMatchObject({ name: "Novo lead", position: 0 });
    const events = await eventsOf(leads[0].id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "criado", payload: { origem: "whatsapp", automatico: true } });
    expect((await conversation(conversationId)).leadId).toBe(leads[0].id);
  });

  it("a person without a WhatsApp profile name still becomes a lead (name empty, phone filled)", async () => {
    const org = await seedOrg(db, "SemNome");
    await recordIncoming(db, org, incoming({ waId: "5511900000001", contactName: null }));
    const [lead] = await leadsOf(org);
    expect(lead).toMatchObject({ name: null, phone: "5511900000001" });
  });

  it("later messages from the same person do not create another lead or another 'criado' event", async () => {
    const org = await seedOrg(db, "Varias");
    for (let i = 0; i < 3; i++) await recordIncoming(db, org, incoming({ waId: "5527911112222", contactName: "Bia" }));
    const leads = await leadsOf(org);
    expect(leads).toHaveLength(1);
    expect(await eventsOf(leads[0].id)).toHaveLength(1);
  });

  it("a repeated message (same wamid) does nothing", async () => {
    const org = await seedOrg(db, "Repetida");
    const msg = incoming({ waId: "5527933334444", wamid: "wamid.LEAD.DUP" });
    await recordIncoming(db, org, msg);
    await recordIncoming(db, org, msg);
    expect(await leadsOf(org)).toHaveLength(1);
  });

  it("two people become two leads, and the same number in two companies becomes one lead in each", async () => {
    const a = await seedOrg(db, "EmpresaA");
    const b = await seedOrg(db, "EmpresaB");
    await recordIncoming(db, a, incoming({ waId: "5527900000010" }));
    await recordIncoming(db, a, incoming({ waId: "5527900000011" }));
    await recordIncoming(db, b, incoming({ waId: "5527900000010" }));
    expect(await leadsOf(a)).toHaveLength(2);
    expect(await leadsOf(b)).toHaveLength(1);
  });

  it("never for the panel simulator or the system channel", async () => {
    const org = await seedOrg(db, "Simulador");
    await recordIncoming(db, org, incoming({ waId: "simulador-1" }), "simulador");
    await recordIncoming(db, org, incoming({ waId: "sistema-1" }), "sistema");
    expect(await leadsOf(org)).toHaveLength(0);
  });

  it("joins a lead that already exists for that number (made by the assistant earlier) without a duplicate or a second 'criado'", async () => {
    const org = await seedOrg(db, "JaExiste");
    const [existing] = await db.insert(schema.lead).values({ organizationId: org, name: "Carlos", phone: "5527955556666", source: "whatsapp", externalId: "5527955556666" }).returning();
    const { conversationId } = await recordIncoming(db, org, incoming({ waId: "5527955556666", contactName: "Carlos do Zap" }));
    expect(await leadsOf(org)).toHaveLength(1);
    expect((await conversation(conversationId)).leadId).toBe(existing.id);
    expect(await eventsOf(existing.id)).toHaveLength(0);
  });

  it("the owner's own number (any 9th-digit variant) is never turned into a lead", async () => {
    const org = await seedOrg(db, "Dono");
    await updateConfig(db, org, { ownerPhone: "+55 (27) 99999-1234" });
    await recordIncoming(db, org, incoming({ waId: "5527999991234" })); // igual ao cadastrado
    await recordIncoming(db, org, incoming({ waId: "552799991234" })); // o WhatsApp às vezes entrega sem o 9
    expect(await leadsOf(org)).toHaveLength(0);
    await recordIncoming(db, org, incoming({ waId: "5527988887777" })); // outra pessoa
    expect(await leadsOf(org)).toHaveLength(1);
  });

  it("the owner's message is still recorded and the conversation exists (only the lead is skipped)", async () => {
    const org = await seedOrg(db, "DonoMsg");
    await updateConfig(db, org, { ownerPhone: "5527999991234" });
    const r = await recordIncoming(db, org, incoming({ waId: "5527999991234" }));
    expect(r.duplicate).toBe(false);
    expect((await conversation(r.conversationId)).leadId).toBeNull();
  });

  it("if the lead cannot be created, the message is still recorded (a failed webhook would make Meta resend it and skip the reply)", async () => {
    const org = await seedOrg(db, "Falha");
    const original = console.error;
    console.error = () => {};
    try {
      const r = await recordIncoming(db, org, incoming({ waId: "5527977778888" }), "whatsapp", {
        ensureLead: async () => {
          throw new Error("banco fora do ar");
        },
      });
      expect(r.duplicate).toBe(false);
      expect(await db.select().from(schema.message).where(eq(schema.message.conversationId, r.conversationId))).toHaveLength(1);
    } finally {
      console.error = original;
    }
  });

  it("the assistant's registrar_lead afterwards updates the same lead", async () => {
    const org = await seedOrg(db, "ComFerramenta");
    const { conversationId } = await recordIncoming(db, org, incoming({ waId: "5527966667777", contactName: "Ana" }));
    const { toolsFor, getConfig } = await import("../src");
    const { makeCtx } = await import("./helpers/context");
    const config = await getConfig(db, org);
    const { ctx } = makeCtx(db, org, conversationId, config, { waId: "5527966667777" });
    const tool = toolsFor(config).find((t) => t.name === "registrar_lead")!;
    await tool.run({ nome: "Ana Souza", interesse: "jantar para 4" }, ctx);
    const leads = await leadsOf(org);
    expect(leads).toHaveLength(1);
    expect(leads[0]).toMatchObject({ name: "Ana Souza", notes: "jantar para 4" });
    expect(await eventsOf(leads[0].id)).toHaveLength(1);
  });
});
