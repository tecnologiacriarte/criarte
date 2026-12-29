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
    await assert.rejects(saveChild({ shift: "Tarde", classroomId }), {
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
    await saveChild({ id: second.id, age: "3", classroomId });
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
    assert.equal(changed.shift, "Tarde");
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
