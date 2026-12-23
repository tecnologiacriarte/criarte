const { test } = require("node:test");
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");
const {
  TeamService,
  InvitationController,
} = require("../dist/auth/invitations");
const { randomUUID } = require("node:crypto");
const url = process.env.TEST_DATABASE_URL;
test(
  "equipe: convite, reenvio, expiração, revogação e ativação única",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const email = randomUUID() + "@example.org";
    const director = {
      id: randomUUID(),
      role: "GESTOR",
      email: "director@example.org",
    };
    let fail = true;
    const tokens = [];
    const team = new TeamService(
      db,
      {
        async invite(to, link) {
          assert.equal(to, email);
          if (fail) throw Error("unavailable");
          tokens.push(link.split("/").at(-1));
        },
      },
      {
        get: (key) =>
          key === "ADMIN_EMAIL" ? director.email : "https://school.example.org",
      },
    );
    const controller = new InvitationController(db);
    const input = { name: "Equipe", email, role: "SECRETARIA", active: true };
    const read = () => db.user.findUniqueOrThrow({ where: { email } });
    const accept = (token) =>
      controller.accept({ token, password: "test-password-1234" });
    const resend = async (id) => {
      await db.user.update({ where: { id }, data: { invitationSentAt: null } });
      await team.save(director, id, { action: "resend" });
    };
    t.after(async () => {
      try {
        await db.user.deleteMany({ where: { email } });
      } finally {
        await db.$disconnect();
      }
    });
    await assert.rejects(
      team.save(
        { ...director, role: "COMERCIAL", email: "other@example.org" },
        undefined,
        input,
      ),
      { status: 403 },
    );
    await assert.rejects(team.save(director, director.id, input), {
      status: 403,
    });
    const result = await team.save(director, undefined, input);
    assert.match(result.notice, /falhou/);
    const { id, invitationHash } = await read();
    assert.equal(invitationHash, null);
    fail = false;
    await resend(id);
    await assert.rejects(team.save(director, id, { action: "resend" }), {
      status: 409,
    });
    await resend(id);
    await assert.rejects(accept(tokens[0]), { status: 400 });
    await db.user.update({
      where: { id },
      data: { invitationExpiresAt: new Date(0) },
    });
    await assert.rejects(accept(tokens[1]), { status: 400 });
    await resend(id);
    await team.save(director, id, { ...input, active: false });
    await assert.rejects(accept(tokens[2]), { status: 400 });
    await team.save(director, id, input);
    await assert.rejects(accept(tokens[2]), { status: 400 });
    const attempts = await Promise.allSettled([
      accept(tokens[3]),
      accept(tokens[3]),
    ]);
    assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal((await read()).invitationPending, false);
  },
);
