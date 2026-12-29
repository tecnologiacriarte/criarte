const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { WorkspaceController } = require("../dist/workspace.controller");
const { presets } = require("../dist/auth/areas");
const url = process.env.TEST_DATABASE_URL;

test(
  "Grupos coloridos, vínculos independentes, lembretes e exclusão segura",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const api = new WorkspaceController(db, {});
    const save = (resource, body, access = presets.COMERCIAL) =>
      api.save({ user: { access } }, resource, body);
    const name = randomUUID();
    const { id } = await db.contact.create({ data: { name } });
    t.after(async () => {
      await db.reminder.deleteMany({ where: { description: name } });
      await db.contact.deleteMany({ where: { id } });
      await db.contactGroup.deleteMany({
        where: { name: { startsWith: name } },
      });
      await db.$disconnect();
    });
    await assert.rejects(save("groups", { name, color: "red" }), {
      status: 400,
    });
    await assert.rejects(save("groups", { name }, presets.SECRETARIA), {
      status: 403,
    });
    await save("groups", { name, color: "#FFAA11" });
    await save("groups", { name: name + " B" });
    const [a, b] = await db.contactGroup.findMany({
      where: { name: { startsWith: name } },
      orderBy: { name: "asc" },
    });
    assert.equal(a.color, "#ffaa11");
    assert.equal(b.color, "#2563eb");
    await save("groups", { id: a.id, name: name + " A", color: "#00aa88" });
    await save("contacts", { id, name, groups: [a.id] });
    const members = async () =>
      (
        await db.contact.findUniqueOrThrow({
          where: { id },
          include: { groups: { orderBy: { name: "asc" } } },
        })
      ).groups;
    assert.equal((await members())[0].name, name + " A");
    assert.equal((await members())[0].color, "#00aa88");
    const rule = await db.reminder.create({
      data: {
        targetType: "groups",
        targetId: b.id,
        rule: "ENTRADA",
        description: name,
      },
    });
    const generated = () =>
      db.reminder.count({ where: { parentId: rule.id, targetId: id } });
    const membership = {
      action: "membership",
      id,
      groupId: b.id,
      member: true,
    };
    await assert.rejects(save("contacts", membership, presets.SECRETARIA), {
      status: 403,
    });
    await save("contacts", membership);
    await save("contacts", membership);
    assert.equal(await generated(), 1);
    assert.equal((await members()).length, 2);
    await assert.rejects(save("groups", { action: "delete", id: b.id }), {
      status: 409,
    });
    await save("contacts", { ...membership, member: false });
    assert.equal(await generated(), 0);
    assert.deepEqual(
      (await members()).map((g) => g.id),
      [a.id],
    );
    await save("contacts", membership);
    await save("groups", { action: "delete", id: a.id });
    assert.deepEqual(
      (await members()).map((g) => g.id),
      [b.id],
    );
  },
);
