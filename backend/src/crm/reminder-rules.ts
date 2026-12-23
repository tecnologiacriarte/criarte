import { Prisma, Reminder } from "@prisma/client";

type Db = Prisma.TransactionClient;
type Membership = { stageId: string | null; groups: { id: string }[] };
function belongs(c: Membership, rule: Reminder) {
  return rule.targetType === "groups"
    ? c.groups.some((g) => g.id === rule.targetId)
    : rule.targetType === "stages"
      ? c.stageId === rule.targetId
      : true;
}
async function schedule(
  db: Db,
  rule: Reminder,
  targetId: string,
  base: Date,
  days: number,
) {
  await db.reminder.create({
    data: {
      parentId: rule.id,
      targetType: "contacts",
      targetId,
      description: rule.description,
      dueAt: new Date(+base + days * 86400000),
    },
  });
}

export async function onMembership(
  db: Db,
  contactId: string,
  before: Membership | null,
) {
  const after = await db.contact.findUniqueOrThrow({
    where: { id: contactId },
    select: { stageId: true, groups: { select: { id: true } } },
  });
  const rules = await db.reminder.findMany({
    where: {
      rule: { in: ["ENTRADA", "SEM_RESPOSTA"] },
      targetType: { in: ["groups", "stages"] },
    },
  });
  for (const rule of rules) {
    const was = before ? belongs(before, rule) : false;
    const now = belongs(after, rule);
    if (was === now) continue;
    if (!now)
      await db.reminder.deleteMany({
        where: { parentId: rule.id, targetId: contactId, completedAt: null },
      });
    else if (rule.rule === "ENTRADA")
      await schedule(db, rule, contactId, new Date(), 2);
    else await scheduleLast(db, rule, contactId);
  }
}

async function scheduleLast(db: Db, rule: Reminder, contactId: string) {
  const message = await db.message.findFirst({
    where: { contactId, direction: { in: ["ENTRADA", "SAIDA"] } },
    orderBy: { createdAt: "desc" },
  });
  if (message?.direction === "SAIDA")
    await schedule(db, rule, contactId, message.createdAt, 3);
}

export async function onConversation(
  db: Db,
  message: { contactId: string; direction: string; createdAt: Date },
) {
  if (message.direction === "NOTA") return;
  const targetId = message.contactId;
  await db.reminder.deleteMany({
    where: { targetId, completedAt: null, parent: { rule: "SEM_RESPOSTA" } },
  });
  if (message.direction !== "SAIDA") return;
  const contact = await db.contact.findUniqueOrThrow({
    where: { id: targetId },
    select: { stageId: true, groups: { select: { id: true } } },
  });
  const rules = await db.reminder.findMany({
    where: {
      rule: "SEM_RESPOSTA",
      OR: [
        { targetType: "contacts", targetId },
        { targetType: { in: ["groups", "stages"] } },
      ],
    },
  });
  for (const rule of rules)
    if (belongs(contact, rule))
      await schedule(db, rule, targetId, message.createdAt, 3);
}

export async function configureRule(db: Db, rule: Reminder) {
  await db.reminder.deleteMany({
    where: { parentId: rule.id, completedAt: null },
  });
  if (rule.rule !== "SEM_RESPOSTA") return;
  const contacts = await db.contact.findMany({
    where:
      rule.targetType === "groups"
        ? { groups: { some: { id: rule.targetId } } }
        : rule.targetType === "stages"
          ? { stageId: rule.targetId }
          : { id: rule.targetId },
    select: { id: true },
  });
  for (const c of contacts) await scheduleLast(db, rule, c.id);
}
