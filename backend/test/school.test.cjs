const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { WorkspaceController } = require("../dist/workspace.controller");
const { AdminController } = require("../dist/admin/admin.controller");
const { presets } = require("../dist/auth/areas");
const url = process.env.TEST_DATABASE_URL;

test(
  "origem, entradas do funil e vagas por situação do aluno",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const run = randomUUID();
    const api = new WorkspaceController(db, { isMaster: () => false });
    const save = (resource, body) =>
      api.save({ user: { access: presets.GESTOR } }, resource, body);
    const name = "Teste " + run;
    const stage = await db.stage.create({ data: { name, position: 1 } });
    t.after(async () => {
      try {
        await db.student.deleteMany({ where: { name } });
        await db.classroom.deleteMany({ where: { name } });
        await db.contact.deleteMany({ where: { name } });
        await db.stageEntry.deleteMany({ where: { stageId: stage.id } });
        await db.stage.deleteMany({ where: { id: stage.id } });
      } finally {
        await db.$disconnect();
      }
    });
    await save("contacts", {
      name,
      kind: "LEAD",
      source: "Indicação",
      groups: [],
      stageId: stage.id,
    });
    const contact = await db.contact.findFirstOrThrow({ where: { name } });
    assert.equal(contact.source, "Indicação");
    await save("contacts", {
      id: contact.id,
      action: "move",
      stageId: stage.id,
    });
    assert.equal(
      await db.stageEntry.count({ where: { stageId: stage.id } }),
      1,
    );
    await save("stages", { id: stage.id, action: "delete" });
    assert.equal(
      await db.stageEntry.count({ where: { stageId: stage.id } }),
      1,
    );
    await save("classrooms", {
      name,
      shift: "Tarde",
      ageRange: "4 anos",
      capacity: "1",
      teachers: [],
    });
    const room = await db.classroom.findUniqueOrThrow({ where: { name } });
    assert.equal(room.shift, "Tarde");
    const student = {
      name,
      guardian: name,
      shift: "Tarde",
      classroomId: room.id,
    };
    const available = async () =>
      (await new AdminController(db).classrooms()).find((c) => c.id === room.id)
        .available;
    await save("students", student);
    assert.equal(await available(), 0);
    await assert.rejects(save("students", student), { status: 409 });
    const { id } = await db.student.findFirstOrThrow({ where: { name } });
    for (const status of ["SAIU", "FORMADO"]) {
      await save("students", { ...student, id, status });
      assert.equal(await available(), 1);
    }
    await save("students", student);
    await assert.rejects(
      save("students", { ...student, id, status: "MATRICULADO" }),
      { status: 409 },
    );
    assert.equal(await db.student.count({ where: { name } }), 2);
  },
);
