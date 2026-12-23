import { PrismaClient, Role, Access } from "@prisma/client";
import * as bcrypt from "bcryptjs";
const db = new PrismaClient();
async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const initialized = await db.user.count();
  if (initialized && process.env.RESET_INITIAL_MANAGER !== "1") return;
  if (!email || !password || password.length < 12)
    throw Error("Defina ADMIN_EMAIL e ADMIN_PASSWORD (12+ caracteres)");
  if (initialized) {
    await db.user.update({
      where: { email, active: true, role: Role.GESTOR },
      data: { passwordHash: await bcrypt.hash(password, 12) },
    });
    return;
  }
  await db.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Gestor inicial",
      role: Role.GESTOR,
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  for (const role of [Role.COMERCIAL, Role.SECRETARIA])
    for (const module of ["CRM", "ADMINISTRATIVO"])
      await db.permission.upsert({
        where: { role_module: { role, module } },
        update: {},
        create: {
          role,
          module,
          access:
            (role === Role.COMERCIAL && module === "CRM") ||
            (role === Role.SECRETARIA && module === "ADMINISTRATIVO")
              ? Access.EDITAR
              : Access.VER,
        },
      });
  if ((await db.stage.count()) === 0)
    for (const [position, name] of [
      "Novo lead",
      "Recebeu valor",
      "Visita agendada",
      "Visitou",
      "Contrato fechado",
      "Não fechou",
    ].entries())
      await db.stage.upsert({
        where: { name },
        update: {},
        create: { name, position: position + 1 },
      });
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
