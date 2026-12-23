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
import { Prisma, Role, Access } from "@prisma/client";
import { isEmail, isUUID, isISO8601 } from "class-validator";
import * as bcrypt from "bcryptjs";
import { AuthGuard, Actor } from "./auth/auth";
import { PrismaService } from "./prisma.service";

const crm = [
  "contacts",
  "children",
  "groups",
  "stages",
  "messages",
  "reminders",
  "events",
];
const admin = [
  "students",
  "teachers",
  "classrooms",
  "products",
  "sales",
  "contracts",
];
const publicUser = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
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

@Controller("workspace")
@UseGuards(AuthGuard)
export class WorkspaceController {
  constructor(private db: PrismaService) {}
  private async access(user: Actor) {
    const permissions = await this.db.permission.findMany({
      where: { role: user.role },
    });
    const level = (module: string) =>
      user.role === "GESTOR"
        ? "EDITAR"
        : (permissions.find((p) => p.module === module)?.access ?? "NENHUM");
    return { crm: level("CRM"), admin: level("ADMINISTRATIVO") };
  }
  @Get()
  async load(@Req() req: { user: Actor }) {
    const user = req.user,
      access = await this.access(user);
    const result: Record<string, unknown> = { user, access };
    const db = this.db;
    if (access.crm !== "NENHUM") {
      const [contacts, children, groups, stages, messages, reminders, events] =
        await db.$transaction([
          db.contact.findMany({
            include: { groups: { select: { id: true } } },
            orderBy: { name: "asc" },
          }),
          db.child.findMany(),
          db.contactGroup.findMany({ orderBy: { name: "asc" } }),
          db.stage.findMany({ orderBy: { position: "asc" } }),
          db.message.findMany({ orderBy: { createdAt: "asc" } }),
          db.reminder.findMany({ orderBy: { dueAt: "asc" } }),
          db.calendarEvent.findMany({ orderBy: { startsAt: "asc" } }),
        ]);
      Object.assign(result, {
        contacts: contacts.map((c) => ({
          ...c,
          groups: c.groups.map((g) => g.id),
        })),
        children,
        groups,
        stages,
        messages,
        reminders,
        events,
      });
    }
    if (access.admin !== "NENHUM") {
      const [students, teachers, classrooms, products, sales, contracts] =
        await db.$transaction([
          db.student.findMany({ orderBy: { name: "asc" } }),
          db.teacher.findMany(),
          db.classroom.findMany({
            include: { teachers: { select: { id: true } } },
            orderBy: { name: "asc" },
          }),
          db.product.findMany(),
          db.sale.findMany({ orderBy: { soldAt: "desc" } }),
          db.contract.findMany({ orderBy: { createdAt: "desc" } }),
        ]);
      Object.assign(result, {
        students,
        teachers,
        classrooms: classrooms.map((c) => ({
          ...c,
          teachers: c.teachers.map((t) => t.id),
        })),
        products,
        sales,
        contracts,
      });
    }
    if (user.role === "GESTOR") {
      result.users = await db.user.findMany({ select: publicUser });
      result.permissions = await db.permission.findMany({
        where: { role: { not: "GESTOR" } },
      });
    }
    return result;
  }

  @Post(":resource")
  async save(
    @Req() req: { user: Actor },
    @Param("resource") resource: string,
    @Body() b: Input,
  ) {
    const user = req.user;
    const access = await this.access(user);
    if (
      !(crm.includes(resource)
        ? access.crm === "EDITAR"
        : admin.includes(resource)
          ? access.admin === "EDITAR"
          : user.role === "GESTOR")
    )
      throw new ForbiddenException();
    if (!b || typeof b !== "object" || Array.isArray(b))
      return invalid("dados");
    const { text, id, ids, choice, date, integer } = fields(b);
    const key = b.id ? id("id") : undefined;
    const where = { id: key };
    const remove = b.action === "delete";
    if (remove && !key) return invalid("id");
    try {
      await this.db.$transaction(
        async (db) => {
          const checkReminders = async (targetType: string) => {
            if (
              await db.reminder.count({ where: { targetType, targetId: key } })
            )
              throw new ConflictException(
                "Remova os lembretes vinculados primeiro.",
              );
          };
          switch (resource) {
            case "contacts": {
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
              if (key && b.action === "move")
                return db.contact.update({
                  where,
                  data: { stageId: b.stageId ? id("stageId") : null },
                });
              const data = {
                name: text("name"),
                phone: b.phone ? text("phone", 32) : null,
                kind: choice("kind", ["LEAD", "CLIENTE"] as const),
                stageId: b.stageId ? id("stageId") : null,
              };
              const groups = ids("groups");
              return key
                ? db.contact.update({
                    where,
                    data: { ...data, groups: { set: groups } },
                  })
                : db.contact.create({
                    data: { ...data, groups: { connect: groups } },
                  });
            }
            case "children": {
              if (remove) return db.child.delete({ where });
              const data = {
                name: text("name"),
                birthDate: b.birthDate ? date("birthDate") : null,
                interest: b.interest ? text("interest") : null,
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
              const data = { name: text("name") };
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
              if (key) return invalid("id");
              return db.message.create({
                data: {
                  contactId: id("contactId"),
                  direction: choice("direction", ["ENTRADA", "SAIDA", "NOTA"]),
                  body: text("body", 5000),
                },
              });
            }
            case "events": {
              if (remove) return db.calendarEvent.delete({ where });
              const data = {
                title: text("title"),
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
              if (key && b.action === "complete")
                return db.reminder.update({
                  where,
                  data: { completedAt: new Date() },
                });
              const targetType = choice("targetType", [
                  "contacts",
                  "groups",
                  "stages",
                ] as const),
                targetId = id("targetId");
              const target = { where: { id: targetId } };
              if (targetType === "contacts")
                await db.contact.findUniqueOrThrow(target);
              else if (targetType === "groups")
                await db.contactGroup.findUniqueOrThrow(target);
              else await db.stage.findUniqueOrThrow(target);
              const data = {
                targetType,
                targetId,
                description: text("description", 1000),
                dueAt: date("dueAt"),
              };
              return key
                ? db.reminder.update({ where, data })
                : db.reminder.create({ data });
            }
            case "teachers": {
              if (remove) return db.teacher.delete({ where });
              const data = { name: text("name"), shift: text("shift") };
              return key
                ? db.teacher.update({ where, data })
                : db.teacher.create({ data });
            }
            case "classrooms": {
              if (remove) return db.classroom.delete({ where });
              const data = {
                name: text("name"),
                ageRange: text("ageRange"),
                capacity: integer("capacity"),
              };
              if (
                key &&
                (await db.student.count({ where: { classroomId: key } })) >
                  data.capacity
              )
                throw new ConflictException(
                  "Capacidade menor que o número de alunos.",
                );
              const teachers = ids("teachers");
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
              const data = {
                name: text("name"),
                guardian: text("guardian"),
                shift: text("shift"),
                classroomId: id("classroomId"),
              };
              const room = await db.classroom.findUniqueOrThrow({
                where: { id: data.classroomId },
              });
              if (
                (await db.student.count({
                  where: {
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
              if (!/^\d{1,10}(\.\d{1,2})?$/.test(price))
                return invalid("preço");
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
                  buyer: text("buyer"),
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
            case "permissions": {
              if (!key || remove) return invalid("id");
              const permission = await db.permission.findUniqueOrThrow({
                where,
              });
              if (permission.role === "GESTOR") throw new ForbiddenException();
              return db.permission.update({
                where,
                data: { access: choice("access", Object.values(Access)) },
              });
            }
            case "users": {
              if (remove || key === user.id) throw new ForbiddenException();
              const email = text("email", 254).toLowerCase();
              if (!isEmail(email)) return invalid("e-mail");
              const data = {
                name: text("name"),
                email,
                role: choice("role", Object.values(Role)),
                active: choice("active", ["true", "false"]) === "true",
              };
              const invalidate = {
                sessionVersion: { increment: 1 },
                resetHash: null,
                resetExpiresAt: null,
              };
              if (key && !b.password)
                return db.user.update({
                  where,
                  data: { ...data, ...invalidate },
                });
              if (
                typeof b.password !== "string" ||
                b.password.length < 12 ||
                Buffer.byteLength(b.password) > 72
              )
                return invalid(
                  "senha (mínimo 12 caracteres e máximo 72 bytes)",
                );
              const passwordHash = await bcrypt.hash(b.password, 12);
              return key
                ? db.user.update({
                    where,
                    data: { ...data, passwordHash, ...invalidate },
                  })
                : db.user.create({ data: { ...data, passwordHash } });
            }
            default:
              return invalid("recurso");
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return { ok: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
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
