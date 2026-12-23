const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { TeamService } = require("../dist/auth/invitations");
const { WorkspaceController } = require("../dist/workspace.controller");
const { presets, effective } = require("../dist/auth/areas");
const url = process.env.TEST_DATABASE_URL;
test(
  "Master pode promover outros usuários, sem alterar a conta principal nem a própria",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const users = ["GESTOR", "SECRETARIA", "COMERCIAL"].map((role) => ({
      id: randomUUID(),
      role,
      email: randomUUID() + "@example.org",
      active: true,
      name: "Equipe",
      passwordHash: "",
    }));
    const [owner, member, other] = users;
    await db.user.createMany({ data: users });
    t.after(async () => {
      try {
        await db.user.deleteMany({
          where: { id: { in: users.map((u) => u.id) } },
        });
      } finally {
        await db.$disconnect();
      }
    });
    const team = new TeamService(db, {}, { get: () => owner.email });
    const api = new WorkspaceController(db, team);
    const change = (user, target, role, extra = {}) =>
      api.save({ user: { ...user, access: effective(user) } }, "users", {
        id: target.id,
        name: target.name,
        email: target.email,
        active: true,
        role,
        ...extra,
      });
    const read = ({ id }) => db.user.findUniqueOrThrow({ where: { id } });
    await assert.rejects(change(member, member, "GESTOR"), { status: 403 });
    await assert.rejects(change(member, other, "GESTOR"), { status: 403 });
    await change(owner, member, "GESTOR", { areaAccess: presets.VISUALIZACAO });
    const promoted = await read(member);
    assert.equal(promoted.role, "GESTOR");
    assert.deepEqual(promoted.areaAccess, presets.GESTOR);
    assert.equal(promoted.sessionVersion, 1);
    await assert.rejects(
      change(promoted, owner, "COMERCIAL", { active: false }),
      { status: 403 },
    );
    await assert.rejects(change(promoted, promoted, "COMERCIAL"), {
      status: 403,
    });
    const promote = (actor, email) =>
      api.save({ user: { ...actor, access: presets.GESTOR } }, "users", {
        id: other.id,
        action: "promote",
        email,
      });
    await assert.rejects(promote(other, other.email), { status: 403 });
    await assert.rejects(promote(promoted, member.email), { status: 409 });
    const result = await promote(promoted, other.email);
    assert.match(result.notice, /Usuários e permissões/);
    const workspace = await api.load({
      user: {
        ...other,
        role: (await read(other)).role,
        access: presets.GESTOR,
      },
    });
    assert(workspace.users.some((u) => u.id === owner.id));
    assert.equal((await read(other)).role, "GESTOR");
    await change(owner, promoted, "SECRETARIA");
    const back = await read(member);
    assert.equal(back.sessionVersion, 2);
    assert.deepEqual(back.areaAccess, presets.SECRETARIA);
    await assert.rejects(change(back, other, "COMERCIAL"), { status: 403 });
  },
);
