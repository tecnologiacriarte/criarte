import { BadRequestException } from "@nestjs/common";
import { Access, Role } from "@prisma/client";
export const areas = [
  "atendimento",
  "contatos",
  "funil",
  "agenda",
  "cadastros",
  "vendas",
  "dashboard",
] as const;
export type Area = (typeof areas)[number];
export type Matrix = Record<Area, Access>;
const uniform = (level: Access) =>
  Object.fromEntries(areas.map((a) => [a, level])) as Matrix;
export const presets: Record<Role, Matrix> = {
  GESTOR: uniform("EDITAR"),
  COMERCIAL: {
    atendimento: "EDITAR",
    contatos: "EDITAR",
    funil: "EDITAR",
    agenda: "EDITAR",
    cadastros: "NENHUM",
    vendas: "NENHUM",
    dashboard: "VER",
  },
  SECRETARIA: {
    atendimento: "EDITAR",
    contatos: "VER",
    funil: "NENHUM",
    agenda: "EDITAR",
    cadastros: "EDITAR",
    vendas: "EDITAR",
    dashboard: "VER",
  },
  VISUALIZACAO: uniform("VER"),
};
export const resources: Record<string, Area> = {
  messages: "atendimento",
  reminders: "atendimento",
  contacts: "contatos",
  children: "contatos",
  groups: "contatos",
  stages: "funil",
  events: "agenda",
  teachers: "cadastros",
  classrooms: "cadastros",
  students: "cadastros",
  products: "cadastros",
  contracts: "vendas",
  sales: "vendas",
  dashboard: "dashboard",
};
export function parseMatrix(raw: unknown): Matrix {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.keys(raw).length !== areas.length ||
    !areas.every(
      (area) =>
        Object.hasOwn(raw, area) &&
        Object.values(Access).includes((raw as Matrix)[area]),
    )
  )
    throw new BadRequestException(
      "Escolha um nível válido em cada uma das sete áreas.",
    );
  return raw as Matrix;
}
export function effective(user: { role: Role; areaAccess: unknown }): Matrix {
  if (user.role === "GESTOR" || user.areaAccess == null)
    return presets[user.role];
  try {
    return parseMatrix(user.areaAccess);
  } catch {
    return uniform("NENHUM");
  }
}
