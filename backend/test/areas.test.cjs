const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { NestFactory } = require("@nestjs/core");
const { JwtService } = require("@nestjs/jwt");
const url = process.env.TEST_DATABASE_URL;
test(
  "autorizações individuais também valem no servidor e nas rotas anteriores",
  { skip: !url },
  async (t) => {
    process.env.DATABASE_URL = url;
    process.env.DIRECT_URL = url;
    process.env.JWT_SECRET = randomUUID();
    const { AppModule } = require("../dist/app.module");
    const { PrismaService } = require("../dist/prisma.service");
    const { areas, resources, presets } = require("../dist/auth/areas");
    const app = await NestFactory.create(AppModule, { logger: false });
    await app.listen(0, "127.0.0.1");
    const db = app.get(PrismaService);
    const id = randomUUID();
    await db.user.create({
      data: {
        id,
        email: id + "@example.org",
        role: "COMERCIAL",
        name: "Equipe",
        passwordHash: "",
      },
    });
    t.after(async () => {
      try {
        await db.user.delete({ where: { id } });
      } finally {
        await app.close();
      }
    });
    const token = app.get(JwtService).sign({ sub: id });
    const base = await app.getUrl();
    async function call(path, expected, payload) {
      const res = await fetch(base + path, {
        headers: {
          authorization: "Bearer " + token,
          "content-type": "application/json",
        },
        method: payload ? "POST" : "GET",
        body: payload && JSON.stringify(payload),
      });
      assert.equal(res.status, expected, path);
      return res.json();
    }
    const set = (areaAccess) =>
      db.user.update({ where: { id }, data: { areaAccess } });
    for (const level of ["VER", "NENHUM"]) {
      await set(Object.fromEntries(areas.map((a) => [a, level])));
      const data = await call("/workspace", 200);
      assert(!data.users && !data.presets);
      for (const resource of Object.keys(resources)) {
        assert.equal(
          Object.hasOwn(
            data,
            resource === "dashboard" ? "dashboardNote" : resource,
          ),
          level === "VER",
          resource,
        );
        for (const body of [{}, { action: "delete", id }])
          await call("/workspace/" + resource, 403, body);
      }
      for (const path of [
        "/crm/contacts",
        "/crm/groups",
        "/crm/stages",
        "/admin/classrooms",
        "/admin/products",
      ])
        await call(path, level === "VER" ? 200 : 403);
      await call("/crm/contacts", 403, { name: "Não criar" });
      await call("/workspace/users", 403, { id });
      await call("/workspace/permissions", 403, { id });
    }
    await set({ ...presets.COMERCIAL, funil: "VER" });
    await call("/workspace/contacts", 403, { action: "move", id, stageId: "" });
    await call("/workspace/contacts", 403, { id, stageId: "" });
    await set({
      ...presets.VISUALIZACAO,
      contatos: "NENHUM",
      cadastros: "NENHUM",
      dashboard: "EDITAR",
    });
    const partial = await call("/workspace", 200);
    assert(
      !partial.contacts &&
        !partial.children &&
        !partial.groups &&
        !partial.products &&
        !partial.students,
    );
    assert(partial.contactOptions.every((c) => !("phone" in c)));
    assert(partial.studentOptions.every((s) => !("guardian" in s)));
    await call("/workspace/dashboard", 201, { note: "Lembrete pessoal" });
    assert.equal(
      (await call("/workspace", 200)).dashboardNote,
      "Lembrete pessoal",
    );
    await call("/crm/contacts", 403);
    await call("/crm/stages", 200);
  },
);
