import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { isUUID, isISO8601, isEmail } from "class-validator";
import { contactPhone, duplicatePhone } from "./crm/contact";
import { TeamService } from "./auth/invitations";
import { AuthGuard, Actor } from "./auth/auth";
import { PrismaService } from "./prisma.service";
import {
  onConversation,
  onMembership,
  configureRule,
} from "./crm/reminder-rules";

import { resources, presets, effective } from "./auth/areas";
const publicUser = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  areaAccess: true,
  invitationPending: true,
  invitationSentAt: true,
  invitationExpiresAt: true,
};
const invalid = (field: string): never => {
  throw new BadRequestException("Confira o campo " + field + ".");
};
type Input = Record<string, unknown>;
function fields(b: Input) {
  const text = (k: string, max = 160) => {
    const v = b[k];
    return typeof v === "string" && v.trim() && v.length <= max
      ? v.trim()
      : invalid(k);
  };
  const id = (k: string) => (isUUID(text(k)) ? text(k) : invalid(k));
  const ids = (k: string) => {
    const list = b[k];
    if (
      !Array.isArray(list) ||
      list.length > 500 ||
      list.some((i) => typeof i !== "string" || !isUUID(i))
    )
      return invalid(k);
    return list.map((id) => ({ id }));
  };
  const choice = <T extends string>(k: string, opts: readonly T[]): T =>
    opts.find((o) => o === b[k]) ?? invalid(k);
  const date = (k: string) => {
    const s = text(k);
    if (!isISO8601(s, { strict: true }) || isNaN(Date.parse(s)))
      return invalid(k);
    return new Date(s);
  };
  const integer = (k: string) => {
    const n = Number(text(k));
    return Number.isSafeInteger(n) && n > 0 && n <= 1000000 ? n : invalid(k);
  };
  return { text, id, ids, choice, date, integer };
}

async function childData(db: Prisma.TransactionClient, b: Input) {
  const { date, text, choice, id } = fields(b);
  const birthDate = b.birthDate ? date("birthDate") : null;
  if (
    birthDate &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.birthDate)) ||
      String(b.birthDate) >
        new Intl.DateTimeFormat("sv-SE", {
          timeZone: "America/Sao_Paulo",
        }).format(new Date()))
  )
    return invalid("data de nascimento");
  const age = birthDate || b.age == null || b.age === "" ? null : Number(b.age);
  if (age !== null && (!/^\d{1,3}$/.test(String(b.age)) || age > 120))
    return invalid("idade");
  const ageUnit =
    age === null || !b.ageUnit ? "anos" : choice("ageUnit", ["anos", "meses"]);
  const classroom = b.classroomId
    ? await db.classroom.findUniqueOrThrow({ where: { id: id("classroomId") } })
    : null;
  return {
    name: text("name"),
    birthDate,
    age,
    ageUnit,
    classroomId: classroom?.id ?? null,
    interest: classroom?.name ?? (b.interest ? text("interest") : null),
    shift: b.shift
      ? choice("shift", ["Manhã", "Tarde", "Integral"])
      : (classroom?.shift ?? null),
  };
}

// A ficha envia somente inclusões, alterações e remoções explícitas.
async function saveChildren(
  db: Prisma.TransactionClient,
  contactId: string,
  changes: unknown,
) {
  if (changes === undefined) return;
  if (!Array.isArray(changes)) return invalid("crianças");
  for (const child of changes) {
    if (!child || typeof child !== "object" || Array.isArray(child))
      return invalid("criança");
    const id = child.id ? fields(child).id("id") : undefined;
    if (child.action === "delete") {
      if (!id) return invalid("criança");
      await db.child.delete({ where: { id, contactId } });
    } else {
      const data = await childData(db, child);
      if (id) await db.child.update({ where: { id, contactId }, data });
      else await db.child.create({ data: { ...data, contactId } });
    }
  }
}

@Controller("workspace")
@UseGuards(AuthGuard)
export class WorkspaceController {
  constructor(
    private db: PrismaService,
    private team: TeamService,
  ) {}

  @Get()
  async load(@Req() req: { user: Actor }) {
    const user = req.user,
      access = user.access,
      db = this.db;
    const result: Record<string, unknown> = { user, access };
    if (access.dashboard !== "NENHUM") {
      const profile = await db.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { dashboardNote: true },
      });
      result.dashboardNote = profile.dashboardNote;
    }
    const funnel = access.funil !== "NENHUM";
    const service = access.atendimento !== "NENHUM";
    const agenda = access.agenda !== "NENHUM";
    const referencedContacts = new Set<string>();
    if (service) {
      const messages = await db.message.findMany({
        orderBy: { createdAt: "asc" },
      });
      const reminders = await db.reminder.findMany({
        orderBy: { dueAt: "asc" },
      });
      result.messages = messages;
      result.reminders = reminders;
      for (const m of messages) referencedContacts.add(m.contactId);
      for (const r of reminders)
        if (r.targetType === "contacts") referencedContacts.add(r.targetId);
    }
    if (agenda) {
      const events = await db.calendarEvent.findMany({
        orderBy: { startsAt: "asc" },
      });
      result.events = events;
      for (const e of events)
        if (e.contactId) referencedContacts.add(e.contactId);
    }
    if (funnel)
      result.stages = await db.stage.findMany({ orderBy: { position: "asc" } });
    if (funnel && access.dashboard !== "NENHUM")
      result.stageEntries = await db.stageEntry.findMany({
        orderBy: { enteredAt: "asc" },
      });
    if (access.contatos !== "NENHUM") {
      const contacts = await db.contact.findMany({
        include: { groups: { select: { id: true } } },
        orderBy: { name: "asc" },
      });
      result.contacts = contacts.map(({ stageId, ...c }) => ({
        ...c,
        ...(funnel ? { stageId } : {}),
        groups: c.groups.map((g) => g.id),
      }));
      result.children = await db.child.findMany();
      const interests = await db.classroom.findMany({
        select: {
          id: true,
          name: true,
          shift: true,
          ageRange: true,
          capacity: true,
          _count: {
            select: { students: { where: { status: "MATRICULADO" } } },
          },
        },
        orderBy: { name: "asc" },
      });
      result.interestOptions = interests.map(
        ({ capacity, _count, ...room }) => ({
          ...room,
          available: Math.max(0, capacity - _count.students),
        }),
      );
      result.kindChanges = await db.contactKindChange.findMany({
        orderBy: { createdAt: "desc" },
      });
      result.groups = await db.contactGroup.findMany({
        orderBy: { name: "asc" },
      });
    } else if (funnel || agenda || service) {
      // Somente referências usadas nos outros módulos. Sem telefone, grupos ou crianças.
      result.contactOptions = await db.contact.findMany({
        where:
          funnel ||
          access.atendimento === "EDITAR" ||
          access.agenda === "EDITAR"
            ? {}
            : { id: { in: [...referencedContacts] } },
        select: { id: true, name: true, stageId: funnel },
        orderBy: { name: "asc" },
      });
    }
    if (access.cadastros !== "NENHUM") {
      result.students = await db.student.findMany({ orderBy: { name: "asc" } });
      result.teachers = await db.teacher.findMany();
      const rooms = await db.classroom.findMany({
        include: { teachers: { select: { id: true } } },
        orderBy: { name: "asc" },
      });
      result.classrooms = rooms.map((c) => ({
        ...c,
        teachers: c.teachers.map((t) => t.id),
      }));
      result.products = await db.product.findMany();
    }
    if (access.vendas !== "NENHUM") {
      const sales = await db.sale.findMany({ orderBy: { soldAt: "desc" } });
      const contracts = await db.contract.findMany({
        orderBy: { createdAt: "desc" },
      });
      result.sales = sales;
      result.contracts = contracts;
      if (access.cadastros === "NENHUM") {
        result.studentOptions = await db.student.findMany({
          where:
            access.vendas === "EDITAR"
              ? {}
              : {
                  id: {
                    in: [
                      ...contracts.map((c) => c.studentId),
                      ...sales.flatMap((s) =>
                        s.studentId ? [s.studentId] : [],
                      ),
                    ],
                  },
                },
          select: { id: true, name: true },
        });
        result.productOptions = await db.product.findMany({
          where:
            access.vendas === "EDITAR"
              ? {}
              : { id: { in: sales.map((s) => s.productId) } },
          select: { id: true, name: true, price: access.vendas === "EDITAR" },
        });
      }
    }
    if (this.team.isMaster(user)) {
      const users = await db.user.findMany({
        select: publicUser,
        orderBy: { name: "asc" },
      });
      result.users = users.map((u) => ({
        ...u,
        owner: this.team.isOwner(u),
        areaAccess: effective(u),
      }));
      result.presets = presets;
    }
    return result;
  }

  private async saveTransaction(
    resource: string,
    write: (db: Prisma.TransactionClient) => Promise<unknown>,
  ) {
    // Se o PostgreSQL abortar uma disputa, releia a ocupação antes de tentar de novo.
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.db.$transaction(write, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        if (
          attempt >= 2 ||
          !["students", "classrooms", "children"].includes(resource) ||
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== "P2034"
        )
          throw error;
      }
    }
  }

  @Post(":resource")
  async save(
    @Req() req: { user: Actor },
    @Param("resource") resource: string,
    @Body() b: Input,
  ) {
    const user = req.user;

    const access = user.access;
    const move = resource === "contacts" && b?.action === "move";
    if (resource === "users") {
      if (!this.team.isMaster(user)) throw new ForbiddenException();
    } else {
      const area = move ? "funil" : resources[resource];
      if (!area || access[area] !== "EDITAR") throw new ForbiddenException();
    }
    if (!b || typeof b !== "object" || Array.isArray(b))
      return invalid("dados");
    const { text, id, ids, choice, date, integer } = fields(b);
    const key = b.id ? id("id") : undefined;
    const where = { id: key };
    if (move && !key) return invalid("id");
    const remove = b.action === "delete";
    if (remove && !key) return invalid("id");
    try {
      if (resource === "users") return await this.team.save(user, key, b);
      await this.saveTransaction(
        resource,
        async (db) => {
          const checkReminders = async (targetType: string) => {
            if (await db.reminder.count({ where: { targetType, targetId: key } }))
              throw new ConflictException(
                "Remova os lembretes vinculados primeiro.",
              );
          };
          switch (resource) {
            case "dashboard": {
              if (typeof b.note !== "string" || b.note.length > 1000)
                return invalid("anotação");
              return db.user.update({
                where: { id: user.id },
                data: { dashboardNote: b.note.trim() },
                select: { id: true },
              });
            }
            case "contacts": {
              if (!move && b.stageId !== undefined && access.funil !== "EDITAR")
                throw new ForbiddenException();

              if (remove) {
                await checkReminders("contacts");
                if (
                  (await db.calendarEvent.count({
                    where: { contactId: key },
                  })) ||
                  (await db.child.count({ where: { contactId: key } }))
                )
                  throw new ConflictException(
                    "Há crianças ou eventos vinculados.",
                  );
                return db.contact.delete({ where });
              }
              const previous = key
                ? await db.contact.findUniqueOrThrow({
                    where,
                    select: {
                      kind: true,
                      stageId: true,
                      groups: { select: { id: true } },
                    },
                  })
                : null;
              const recordStage = async (contact: {
                id: string;
                stageId: string | null;
              }) => {
                await onMembership(db, contact.id, previous);
                if (contact.stageId && contact.stageId !== previous?.stageId) {
                  const stage = await db.stage.findUniqueOrThrow({
                    where: { id: contact.stageId },
                  });
                  await db.stageEntry.create({
                    data: { stageId: stage.id, stageName: stage.name },
                  });
                }
              };
              if (key && b.action === "move") {
                const moved = await db.contact.update({
                  where,
                  data: { stageId: b.stageId ? id("stageId") : null },
                });
                return recordStage(moved);
              }
              if (b.action === "membership") {
                if (!key) return invalid("id");
                const group = { id: id("groupId") };
                if (typeof b.member !== "boolean") return invalid("member");
                await db.contactGroup.findUniqueOrThrow({ where: group });
                await db.contact.update({
                  where,
                  data: {
                    groups: b.member ? { connect: group } : { disconnect: group },
                  },
                });
                return onMembership(db, key, previous);
              }
              const optional = (field: string, max: number) =>
                b[field] === undefined
                  ? undefined
                  : b[field]
                    ? text(field, max)
                    : null;
              const email = optional("email", 254);
              if (email && !isEmail(email)) return invalid("e-mail");
              const kind = !previous
                ? "LEAD"
                : b.kind === undefined
                  ? previous.kind
                  : choice("kind", ["LEAD", "CLIENTE"] as const);
              if (previous && key && previous.kind !== kind)
                await db.contactKindChange.create({
                  data: {
                    contactId: key,
                    fromKind: previous.kind,
                    toKind: kind,
                    authorId: user.id,
                    authorName: user.name,
                  },
                });
              const profile = {
                kind,
                source: optional("source", 160),
                phone: contactPhone(b.phone),
                email,
                notes: optional("notes", 5000),
              };
              if (b.action === "profile") {
                if (!key) return invalid("id");
                await saveChildren(db, key, b.children);
                return db.contact.update({
                  where,
                  data: {
                    ...profile,
                    name: b.name === undefined ? undefined : text("name"),
                  },
                });
              }
              const data = {
                ...profile,
                name: text("name"),
                ...(b.stageId !== undefined
                  ? { stageId: b.stageId ? id("stageId") : null }
                  : {}),
              };
              const groups = ids("groups");
              const contact = key
                ? await db.contact.update({
                    where,
                    data: { ...data, groups: { set: groups } },
                  })
                : await db.contact.create({
                    data: { ...data, groups: { connect: groups } },
                  });
              await saveChildren(db, contact.id, b.children);
              return recordStage(contact);
            }
            case "children": {
              if (remove) return db.child.delete({ where });
              const data = {
                ...(await childData(db, b)),
                contactId: id("contactId"),
              };
              return key
                ? db.child.update({ where, data })
                : db.child.create({ data });
            }
            case "groups": {
              if (remove) {
                await checkReminders("groups");
                return db.contactGroup.delete({ where });
              }
              const color = b.color === undefined ? undefined : text("color", 7);
              if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color))
                return invalid("cor");
              const data = { name: text("name"), color: color?.toLowerCase() };
              return key
                ? db.contactGroup.update({ where, data })
                : db.contactGroup.create({ data });
            }
            case "stages": {
              if (remove) {
                await checkReminders("stages");
                return db.stage.delete({ where });
              }
              const name = text("name"),
                position = integer("position");
              const list = await db.stage.findMany({
                orderBy: { position: "asc" },
              });
              const item = key
                ? await db.stage.update({ where, data: { name } })
                : await db.stage.create({ data: { name, position } });
              const ordered = list.filter((s) => s.id !== item.id);
              ordered.splice(position - 1, 0, item);
              for (const [index, stage] of ordered.entries())
                if (stage.position !== index + 1)
                  await db.stage.update({
                    where: { id: stage.id },
                    data: { position: index + 1 },
                  });
              return;
            }
            case "messages": {
              if (b.action === "read")
                return db.message.updateMany({
                  where: {
                    contactId: id("contactId"),
                    direction: "ENTRADA",
                    readAt: null,
                  },
                  data: { readAt: new Date() },
                });
              if (key) return invalid("id");
              const message = await db.message.create({
                data: {
                  authorId: user.id,
                  authorName: user.name,
                  contactId: id("contactId"),
                  direction: choice("direction", ["ENTRADA", "SAIDA", "NOTA"]),
                  body: text("body", 5000),
                },
              });
              return onConversation(db, message);
            }
            case "events": {
              if (remove) return db.calendarEvent.delete({ where });
              const data = {
                title: text("title"),
                calendar:
                  b.calendar === undefined
                    ? undefined
                    : choice("calendar", [
                        "GERAL",
                        "VISITAS",
                        "ANIVERSARIOS",
                        "DIRETORA",
                        "SECRETARIA",
                      ]),
                startsAt: date("startsAt"),
                endsAt: date("endsAt"),
                contactId: b.contactId ? id("contactId") : null,
              };
              if (data.endsAt <= data.startsAt)
                throw new BadRequestException(
                  "O término deve ser posterior ao início.",
                );
              if (data.contactId)
                await db.contact.findUniqueOrThrow({
                  where: { id: data.contactId },
                });
              return key
                ? db.calendarEvent.update({ where, data })
                : db.calendarEvent.create({ data });
            }
            case "reminders": {
              if (remove) return db.reminder.delete({ where });
              if (key && b.action === "complete") {
                const item = await db.reminder.findUniqueOrThrow({ where });
                if (item.rule)
                  throw new BadRequestException(
                    "Conclua um lembrete gerado pela regra.",
                  );
                return db.reminder.update({
                  where,
                  data: { completedAt: new Date() },
                });
              }
              const targetType = choice("targetType", [
                  "contacts",
                  "groups",
                  "stages",
                ] as const),
                targetId = id("targetId");
              const target = { where: { id: targetId } };
              if (
                (targetType === "groups" && access.contatos === "NENHUM") ||
                (targetType === "stages" && access.funil === "NENHUM")
              )
                throw new ForbiddenException();
              if (targetType === "contacts")
                await db.contact.findUniqueOrThrow(target);
              else if (targetType === "groups")
                await db.contactGroup.findUniqueOrThrow(target);
              else await db.stage.findUniqueOrThrow(target);
              const rule =
                b.rule && b.rule !== "DATA"
                  ? choice("rule", ["ENTRADA", "SEM_RESPOSTA"])
                  : null;
              if (rule === "ENTRADA" && targetType === "contacts")
                throw new BadRequestException("Escolha um grupo ou etapa.");
              const data = {
                targetType,
                targetId,
                rule,
                description: text("description", 1000),
                dueAt: rule ? null : date("dueAt"),
              };
              const reminder = key
                ? await db.reminder.update({ where, data })
                : await db.reminder.create({ data });
              return configureRule(db, reminder);
            }
            case "teachers": {
              if (remove) return db.teacher.delete({ where });
              const rooms =
                b.classrooms === undefined ? undefined : ids("classrooms");
              const data = { name: text("name"), shift: text("shift") };
              return key
                ? db.teacher.update({
                    where,
                    data: {
                      ...data,
                      classrooms: rooms ? { set: rooms } : undefined,
                    },
                  })
                : db.teacher.create({
                    data: {
                      ...data,
                      classrooms: rooms ? { connect: rooms } : undefined,
                    },
                  });
            }
            case "classrooms": {
              if (remove) return db.classroom.delete({ where });
              const data = {
                name: text("name"),
                ageRange: text("ageRange"),
                shift: choice("shift", ["Manhã", "Tarde", "Integral"]),
                capacity: integer("capacity"),
              };
              if (
                key &&
                (await db.student.count({
                  where: { classroomId: key, status: "MATRICULADO" },
                })) > data.capacity
              )
                throw new ConflictException(
                  "Capacidade menor que o número de alunos.",
                );
              const teachers = ids("teachers");
              if (key)
                await db.child.updateMany({
                  where: { classroomId: key },
                  data: { interest: data.name },
                });
              return key
                ? db.classroom.update({
                    where,
                    data: { ...data, teachers: { set: teachers } },
                  })
                : db.classroom.create({
                    data: { ...data, teachers: { connect: teachers } },
                  });
            }
            case "students": {
              if (remove) return db.student.delete({ where });
              const status =
                b.status === undefined
                  ? key
                    ? (await db.student.findUniqueOrThrow({ where })).status
                    : "MATRICULADO"
                  : choice("status", ["MATRICULADO", "FORMADO", "SAIU"] as const);
              const data = {
                status,
                name: text("name"),
                guardian: text("guardian"),
                shift: text("shift"),
                classroomId: id("classroomId"),
              };
              const room = await db.classroom.findUniqueOrThrow({
                where: { id: data.classroomId },
              });
              if (
                status === "MATRICULADO" &&
                (await db.student.count({
                  where: {
                    status: "MATRICULADO",
                    classroomId: room.id,
                    id: key ? { not: key } : undefined,
                  },
                })) >= room.capacity
              )
                throw new ConflictException("Turma sem vagas.");
              return key
                ? db.student.update({ where, data })
                : db.student.create({ data });
            }
            case "products": {
              if (remove) return db.product.delete({ where });
              const price = text("price");
              if (!/^\d{1,10}(\.\d{1,2})?$/.test(price)) return invalid("preço");
              const data = {
                name: text("name"),
                category: text("category"),
                price,
              };
              return key
                ? db.product.update({ where, data })
                : db.product.create({ data });
            }
            case "sales": {
              if (key) return invalid("id");
              const product = await db.product.findUniqueOrThrow({
                where: { id: id("productId") },
              });
              return db.sale.create({
                data: {
                  studentId: b.studentId ? id("studentId") : null,
                  buyer: b.buyer
                    ? text("buyer")
                    : (
                        await db.student.findUniqueOrThrow({
                          where: { id: id("studentId") },
                        })
                      ).name,
                  productId: product.id,
                  quantity: integer("quantity"),
                  unitPrice: product.price,
                  paymentMethod: text("paymentMethod"),
                  notes: b.notes ? text("notes", 1000) : null,
                  soldAt: date("soldAt"),
                },
              });
            }
            case "contracts": {
              if (key) return invalid("id");
              return db.contract.create({
                data: {
                  studentId: id("studentId"),
                  templateVersion: "1",
                  content: text("content", 50000),
                },
              });
            }
            default:
              return invalid("recurso");
          }
        },
      );
      return { ok: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (resource === "contacts" && error.code === "P2002")
          throw new ConflictException(duplicatePhone);
        if (resource === "groups" && error.code === "P2002")
          throw new ConflictException("Já existe um grupo com esse nome.");
        if (error.code === "P2002")
          throw new ConflictException("Já existe um cadastro com esses dados.");
        if (error.code === "P2003")
          throw new ConflictException(
            "Há registros vinculados. Confira os cadastros.",
          );
        if (["P2025", "P2018", "P2034"].includes(error.code))
          throw new ConflictException(
            "Dados alterados. Atualize a página e tente novamente.",
          );
      }
      throw error;
    }
  }
}
