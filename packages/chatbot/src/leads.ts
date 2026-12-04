import { and, eq, isNull } from "drizzle-orm";
import { ensureStages, schema, type Db } from "@dynamo/db";

const digits = (v: string) => v.replace(/\D/g, "");

/**
 * Mesmo telefone, ignorando formatação e o 9º dígito que o WhatsApp às vezes tira dos números do Brasil (compara os 8
 * últimos dígitos). Só para reconhecer o número do dono; não serve para unir clientes.
 */
export function isSamePhone(a: string | null, b: string): boolean {
  if (!a) return false;
  const x = digits(a);
  const y = digits(b);
  return x.length >= 8 && y.length >= 8 && x.slice(-8) === y.slice(-8);
}

/**
 * O cliente vira lead no CRM assim que manda a primeira mensagem: etapa "Novo lead", origem WhatsApp, telefone e o nome do
 * perfil dele. Usa a mesma chave que a ferramenta `registrar_lead` (empresa + whatsapp + telefone), então nunca duplica:
 * quando a IA qualifica depois, ela só completa o mesmo lead. Fica de fora o telefone do dono (os testes dele não são lead).
 */
export async function ensureLeadForContact(
  db: Db,
  organizationId: string,
  conversation: { id: string; leadId: string | null },
  contact: { waId: string; contactName: string | null },
): Promise<string | null> {
  if (conversation.leadId) return conversation.leadId;
  const [config] = await db.select({ ownerPhone: schema.botConfig.ownerPhone }).from(schema.botConfig).where(eq(schema.botConfig.organizationId, organizationId));
  if (isSamePhone(config?.ownerPhone ?? null, contact.waId)) return null;

  const [first] = await ensureStages(db, organizationId);
  const [created] = await db
    .insert(schema.lead)
    .values({ organizationId, name: contact.contactName, phone: contact.waId, source: "whatsapp", externalId: contact.waId, stageId: first.id })
    .onConflictDoNothing({ target: [schema.lead.organizationId, schema.lead.source, schema.lead.externalId] })
    .returning({ id: schema.lead.id });
  let leadId = created?.id;
  if (created) {
    await db.insert(schema.leadEvent).values({ organizationId, leadId: created.id, type: "criado", payload: { origem: "whatsapp", automatico: true } });
  } else {
    const [existing] = await db
      .select({ id: schema.lead.id })
      .from(schema.lead)
      .where(and(eq(schema.lead.organizationId, organizationId), eq(schema.lead.source, "whatsapp"), eq(schema.lead.externalId, contact.waId)));
    leadId = existing?.id;
  }
  if (!leadId) return null;
  await db
    .update(schema.conversation)
    .set({ leadId })
    .where(and(eq(schema.conversation.id, conversation.id), eq(schema.conversation.organizationId, organizationId), isNull(schema.conversation.leadId)));
  return leadId;
}
