const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { WorkspaceController } = require("../dist/workspace.controller");
const { CrmController } = require("../dist/crm/crm.controller");
const { presets } = require("../dist/auth/areas");
const url = process.env.TEST_DATABASE_URL;

test(
  "Contatos começam como lead e o histórico acompanha apenas trocas confirmadas",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const api = new WorkspaceController(db, {});
    const name = randomUUID();
    const actor = { id: randomUUID(), name: "Ana", access: presets.COMERCIAL };
    const save = (data, user = actor) => api.save({ user }, "contacts", data);
    t.after(async () => {
      await db.contact.deleteMany({ where: { name } });
      await db.$disconnect();
    });
    await save({ name, groups: [], kind: "CLIENTE", source: "Google" });
    const contact = await db.contact.findFirstOrThrow({ where: { name } });
    assert.equal(contact.kind, "LEAD");
    const other = await new CrmController(db).create({
      name,
      kind: "CLIENTE",
      phone: "11987654321",
    });
    assert.equal(other.kind, "LEAD");
    const id = contact.id;
    const profile = { id, action: "profile", kind: "CLIENTE" };
    const history = () =>
      db.contactKindChange.findMany({
        where: { contactId: id },
        orderBy: { createdAt: "asc" },
      });
    await assert.rejects(save({ ...profile, phone: other.phone }), {
      status: 409,
    });
    assert.equal((await history()).length, 0);
    await save({ ...profile, source: "Instagram", authorName: "Outra pessoa" });
    await save(profile);
    await save({ id, action: "profile", notes: "Sem alteração de tipo" });
    const changes = await history();
    assert.equal(changes.length, 1);
    assert.equal(changes[0].fromKind, "LEAD");
    assert.equal(changes[0].toKind, "CLIENTE");
    assert.equal(changes[0].authorName, "Ana");
    assert.equal(changes[0].authorId, actor.id);
    assert.ok(changes[0].createdAt instanceof Date);
    await save(
      { id, kind: "LEAD", name, groups: [] },
      { ...actor, name: "Bia", id: randomUUID() },
    );
    const after = await history();
    assert.equal(after.length, 2);
    assert.equal(after[1].authorName, "Bia");
    assert.equal(after[1].fromKind, "CLIENTE");
    assert.equal(after[1].toKind, "LEAD");
    assert.equal(
      (await db.contact.findUniqueOrThrow({ where: { id } })).source,
      "Instagram",
    );
  },
);

test(
  "Ficha lateral respeita permissões e preserva os demais dados",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const api = new WorkspaceController(db, {});
    const name = randomUUID();
    const tail = String(Date.now()).slice(-7);
    const phone = "(21) 99" + tail;
    const lid = tail + "@lid";
    const group = await db.contactGroup.create({ data: { name } });
    t.after(async () => {
      await db.contact.deleteMany({ where: { name } });
      await db.contactGroup.delete({ where: { id: group.id } });
      await db.$disconnect();
    });
    const { id } = await db.contact.create({
      data: {
        name,
        phone,
        whatsappLid: lid,
        kind: "CLIENTE",
        groups: { connect: { id: group.id } },
      },
    });
    const save = (data, access = presets.COMERCIAL) =>
      api.save({ user: { access } }, "contacts", {
        id,
        action: "profile",
        ...data,
      });
    await assert.rejects(save({ notes: "x" }, presets.SECRETARIA), {
      status: 403,
    });
    await assert.rejects(save({ email: "inválido" }), { status: 400 });
    await save({
      email: "teste@example.org",
      notes: "Visita\nsexta",
      source: "Indicação",
    });
    await save({ phone: "+55 21 99" + tail });
    const profile = await db.contact.findUniqueOrThrow({
      where: { id },
      include: { groups: true },
    });
    assert.equal(profile.email, "teste@example.org");
    assert.equal(profile.notes, "Visita\nsexta");
    assert.equal(profile.source, "Indicação");
    assert.equal(profile.kind, "CLIENTE");
    assert.equal(profile.groups[0].id, group.id);
    assert.equal(profile.whatsappLid, lid);
    const conflict = {
      status: 409,
      message: "Já existe um contato com esse telefone.",
    };
    await assert.rejects(
      new CrmController(db).create({ name, phone: "219" + tail }),
      conflict,
    );
    await assert.rejects(
      api.save({ user: { access: presets.COMERCIAL } }, "contacts", {
        name,
        phone,
        groups: [],
        kind: "LEAD",
      }),
      conflict,
    );
    const other = await db.contact.create({ data: { name } });
    await assert.rejects(
      save({ id: other.id, phone: "552199" + tail }),
      conflict,
    );
    await save({ phone: "(31) 99" + tail, notes: "" });
    const changed = await db.contact.findUniqueOrThrow({ where: { id } });
    assert.equal(changed.whatsappLid, null);
    assert.equal(changed.notes, null);
  },
);
