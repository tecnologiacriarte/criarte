const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { WorkspaceController } = require("../dist/workspace.controller");
const { presets } = require("../dist/auth/areas");
const url = process.env.TEST_DATABASE_URL;

test(
  "Interesse de irmãos, vagas da equipe comercial e mudanças de matrícula",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const api = new WorkspaceController(db, { isMaster: () => false });
    const admin = { user: { access: presets.GESTOR } };
    const commercial = {
      user: { access: { ...presets.COMERCIAL, dashboard: "NENHUM" } },
    };
    const name = randomUUID();
    const { id: contactId } = await db.contact.create({ data: { name } });
    const saveChild = (data) =>
      api.save(commercial, "children", { name, contactId, ...data });
    t.after(async () => {
      await db.student.deleteMany({ where: { name } });
      await db.contact.deleteMany({ where: { id: contactId } });
      await db.classroom.deleteMany({ where: { name: { startsWith: name } } });
      await db.teacher.deleteMany({ where: { name } });
      await db.$disconnect();
    });
    const teacher = await db.teacher.create({ data: { name, shift: "Manhã" } });
    const room = {
      name,
      shift: "Manhã",
      capacity: "1",
      ageRange: "3 anos",
      teachers: [teacher.id],
    };
    await api.save(admin, "classrooms", room);
    const { id: classroomId } = await db.classroom.findUniqueOrThrow({
      where: { name },
    });
    const vacancies = async () => {
      const data = await api.load(commercial);
      assert.ok(!data.classrooms && !data.students && !data.teachers);
      const info = data.interestOptions.find((r) => r.id === classroomId);
      assert.deepEqual(Object.keys(info).sort(), [
        "ageRange",
        "available",
        "id",
        "name",
        "shift",
      ]);
      return info.available;
    };
    await assert.rejects(saveChild({ birthDate: "2999-01-01" }), {
      status: 400,
    });
    await assert.rejects(saveChild({ age: "-1" }), { status: 400 });
    await assert.rejects(saveChild({ shift: "Inválido", classroomId }), {
      status: 400,
    });
    await saveChild({ birthDate: "2023-05-10", age: "50", classroomId });
    await saveChild({ age: "2", shift: "Integral" });
    const children = await db.child.findMany({ where: { contactId } });
    assert.equal(children.length, 2);
    const first = children.find((c) => c.birthDate);
    const second = children.find((c) => !c.birthDate);
    assert.equal(first.age, null);
    assert.equal(first.shift, "Manhã");
    assert.equal(second.age, 2);
    await saveChild({
      id: second.id,
      age: "3",
      classroomId,
      shift: "Integral",
    });
    assert.equal(await vacancies(), 1);
    const student = { name, guardian: name, shift: "Manhã", classroomId };
    const attempts = await Promise.allSettled([
      api.save(admin, "students", student),
      api.save(admin, "students", student),
    ]);
    assert.equal(
      attempts.filter((item) => item.status === "fulfilled").length,
      1,
    );
    assert.equal(
      attempts.find((item) => item.status === "rejected").reason.message,
      "Turma sem vagas.",
    );
    assert.equal(await db.student.count({ where: { classroomId } }), 1);
    assert.equal(await vacancies(), 0);
    const { id } = await db.student.findFirstOrThrow({
      where: { classroomId },
    });
    await api.save(admin, "students", { id, action: "delete" });
    assert.equal(await vacancies(), 1);
    await api.save(admin, "classrooms", {
      ...room,
      id: classroomId,
      name: name + " II",
      shift: "Tarde",
    });
    const changed = await db.child.findUniqueOrThrow({
      where: { id: second.id },
    });
    assert.equal(changed.shift, "Integral");
    assert.equal(changed.interest, name + " II");
    await saveChild({ action: "delete", id: second.id });
    assert.equal(await db.child.count({ where: { contactId } }), 1);
    await api.save(admin, "classrooms", { id: classroomId, action: "delete" });
    const unlinked = await db.child.findUniqueOrThrow({
      where: { id: first.id },
    });
    assert.equal(unlinked.classroomId, null);
    assert.equal(unlinked.interest, name + " II");
  },
);

test(
  "Ficha grava irmãos sem matrícula, preserva o vínculo e desfaz o lote em caso de erro",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const api = new WorkspaceController(db, { isMaster: () => false });
    const user = { user: { access: presets.COMERCIAL } };
    const name = randomUUID();
    t.after(async () => {
      await db.contact.deleteMany({ where: { name: { startsWith: name } } });
      await db.$disconnect();
    });
    const baby = {
      name: "Lia",
      age: "7",
      ageUnit: "meses",
      interest: "Berçário I",
      shift: "Manhã",
    };
    const sibling = {
      name: "Teo",
      age: "3",
      ageUnit: "anos",
      interest: "Maternal II",
      shift: "Tarde",
    };
    await api.save(user, "contacts", {
      name,
      groups: [],
      children: [baby, sibling],
    });
    const { id } = await db.contact.findFirstOrThrow({ where: { name } });
    const list = () =>
      db.child.findMany({ where: { contactId: id }, orderBy: { name: "asc" } });
    const [a, b] = await list();
    assert.deepEqual(
      [a.age, a.ageUnit, a.interest, a.shift],
      [7, "meses", "Berçário I", "Manhã"],
    );
    assert.deepEqual(
      [b.age, b.ageUnit, b.interest, b.shift],
      [3, "anos", "Maternal II", "Tarde"],
    );
    const save = (children, contactId = id) =>
      api.save(user, "contacts", {
        id: contactId,
        action: "profile",
        children,
      });
    const remove = { id: b.id, action: "delete" };
    const other = await db.contact.create({ data: { name: name + "2" } });
    await assert.rejects(save([remove], other.id), { status: 409 });
    await assert.rejects(save([remove, { ...baby, ageUnit: "dias" }]), {
      status: 400,
    });
    assert.equal((await list()).length, 2);
    await save([remove, { ...baby, id: a.id, age: "8", shift: "Integral" }]);
    const rows = await list();
    assert.equal(rows.length, 1);
    assert.equal(rows[0].age, 8);
    assert.equal(rows[0].shift, "Integral");
  },
);
