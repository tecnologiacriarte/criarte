const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHmac, randomUUID } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { WhatsAppController } = require("../dist/integrations/whatsapp");
const url = process.env.TEST_DATABASE_URL;
const master = { user: { master: true } };
const config = {
  get: (key) =>
    ({
      WAHA_URL: "http://localhost:55439",
      WAHA_API_KEY: "local",
      WAHA_WEBHOOK_SECRET: "testsecret",
    })[key],
};
const team = { isMaster: (user) => user.master };
test("Verificação exclusiva da diretora, número divergente e desconexão", async () => {
  const service = new WhatsAppController({}, config, team);
  await assert.rejects(service.status({ user: {} }), { status: 403 });
  await assert.rejects(service.connect({ user: {} }, {}), { status: 403 });
  await assert.rejects(service.connect(master, { phone: "123" }), {
    status: 400,
  });
  service.connection = async () => ({ phone: "5511998761234" });
  for (const [status, id, state] of [
    ["WORKING", "5511998761234@c.us", "CONNECTED"],
    ["WORKING", "5511998761235@c.us", "MISMATCH"],
    ["FAILED", null, "OFFLINE"],
    ["STOPPED", null, "OFFLINE"],
  ]) {
    service.call = async () => ({ status, me: { id } });
    assert.equal((await service.status(master)).state, state);
  }
});
test(
  "WhatsApp grava uma entrada por ID e preserva contato existente",
  { skip: !url },
  async (t) => {
    const db = new PrismaClient({ datasourceUrl: url });
    const service = new WhatsAppController(db, config, team);
    service.connection = async () => ({ phone: "5511998761234" });
    const number = "998" + String(Date.now()).slice(-9);
    const contact = await db.contact.create({
      data: { phone: "+" + number, name: "Teste" },
    });
    const id = randomUUID();
    t.after(async () => {
      await db.message.deleteMany({ where: { contactId: contact.id } });
      await db.contact.delete({ where: { id: contact.id } });
      await db.$disconnect();
    });
    const payload = {
      id,
      from: number + "@c.us",
      fromMe: false,
      body: "Olá, escola!",
    };
    const send = (msg, me = "5511998761234@c.us", valid = true) => {
      const event = {
        session: "default",
        event: "message",
        me: { id: me },
        payload: msg,
      };
      const rawBody = Buffer.from(JSON.stringify(event));
      const sig = createHmac("sha512", valid ? "testsecret" : "other")
        .update(rawBody)
        .digest("hex");
      return service.receive({ rawBody }, sig, event);
    };
    await assert.rejects(send(payload, undefined, false), { status: 401 });
    await send(payload, "5511998761235@c.us");
    await send({ ...payload, fromMe: true });
    await send({ ...payload, from: "123@g.us" });
    assert.equal(
      await db.message.count({ where: { contactId: contact.id } }),
      0,
    );
    await Promise.all([send(payload), send(payload)]);
    const entries = await db.message.findMany({
      where: { externalId: "waha:" + id },
    });
    assert.equal(entries.length, 1);
    assert.equal(entries[0].contactId, contact.id);
    assert.equal(entries[0].body, payload.body);
    assert.equal(entries[0].readAt, null);
    assert.equal(entries[0].direction, "ENTRADA");
  },
);
