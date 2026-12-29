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
function outbound() {
  const sent = [],
    history = [],
    reads = [];
  const db = {
    contact: {
      findUnique: async () => ({ id: "parent", phone: "(11) 98765-4321" }),
      findUniqueOrThrow: async () => ({ groups: [] }),
    },
    message: {
      create: async ({ data }) => {
        history.push(data);
        return data;
      },
      findFirst: async () => ({ createdAt: new Date(1000) }),
      updateMany: async ({ where }) => reads.push(where),
    },
    reminder: { deleteMany: async () => {}, findMany: async () => [] },
    $transaction: async (run) => run(db),
  };
  const service = new WhatsAppController(db, config, team);
  service.connection = async () => ({ phone: "5511998761234" });
  service.call = async (path, body) => {
    if (path === "sessions/default")
      return { status: "WORKING", me: { id: "5511998761234@c.us" } };
    sent.push({ path, body });
    return { id: String(sent.length) };
  };
  return { service, sent, history, reads, db };
}
const agent = { user: { name: "Ana", id: "1" } };
const reply = {
  contactId: "parent",
  text: " Olá! ",
  authorName: "Outro",
  lastIncomingId: "msg",
};
test("Respostas simultâneas usam a sessão da escola e identificam cada atendente", async () => {
  const { service, sent, history, reads } = outbound();
  assert.deepEqual(Reflect.getMetadata("access", service.send), {
    module: "atendimento",
    write: true,
  });
  await Promise.all([
    service.send(agent, reply),
    service.send({ user: { id: "2", name: "Bia" } }, reply),
  ]);
  assert.deepEqual(sent[0], {
    path: "sendText",
    body: { session: "default", chatId: "5511987654321@c.us", text: "Olá!" },
  });
  assert.deepEqual(
    history.map((m) => [m.authorId, m.authorName, m.externalId]),
    [
      ["1", "Ana", "waha:1"],
      ["2", "Bia", "waha:2"],
    ],
  );
  assert.equal(history[0].status, "WHATSAPP");
  assert.equal(history[0].direction, "SAIDA");
  assert.deepEqual(reads[0], {
    contactId: "parent",
    direction: "ENTRADA",
    readAt: null,
    createdAt: { lte: new Date(1000) },
  });
});
test("Envia imagem e PDF com legenda para o identificador privado", async () => {
  const { service, sent, history, db } = outbound();
  db.contact.findUnique = async () => ({
    id: "parent",
    whatsappLid: "123456789@lid",
  });
  for (const [originalname, magic, path] of [
    ["foto.png", "89504e470d0a1a0a", "sendImage"],
    ["lista.pdf", "255044462d", "sendFile"],
  ]) {
    const buffer = Buffer.from(magic, "hex");
    await service.send(agent, reply, { originalname, buffer });
    const last = sent.at(-1);
    assert.equal(last.path, path);
    assert.equal(last.body.chatId, "123456789@lid");
    assert.equal(last.body.caption, "Olá!");
    assert.equal(last.body.file.data, buffer.toString("base64"));
    assert.ok(history.at(-1).body.includes(originalname));
  }
});
test("Não registra envio vazio, anexo inválido, sessão divergente ou falta de confirmação", async () => {
  const { service, sent, history, reads } = outbound();
  await assert.rejects(service.send(agent, { ...reply, text: " " }), {
    status: 400,
  });
  await assert.rejects(
    service.send(agent, reply, {
      originalname: "a.pdf",
      buffer: Buffer.from("texto"),
    }),
    { status: 400 },
  );
  service.connection = async () => ({ phone: "5511998761235" });
  await assert.rejects(service.send(agent, reply), { status: 503 });
  assert.equal(sent.length, 0);
  service.connection = async () => ({ phone: "5511998761234" });
  service.call = async () => ({
    status: "WORKING",
    me: { id: "5511998761234@c.us" },
  });
  await assert.rejects(service.send(agent, reply), { status: 503 });
  assert.equal(history.length + reads.length, 0);
});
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
    const fresh = "551199" + String(Date.now()).slice(-7);
    const freshMessage = {
      ...payload,
      from: fresh + "@c.us",
      id: randomUUID(),
    };
    await send(freshMessage);
    const created = await db.contact.findUniqueOrThrow({
      where: { phone: "+" + fresh },
    });
    try {
      assert.equal(created.source, "WhatsApp");
      assert.equal(created.kind, "LEAD");
      assert.equal(created.name, "+" + fresh);
      await db.contact.update({
        where: { id: created.id },
        data: { name: "Responsável", phone: "(11) " + fresh.slice(4) },
      });
      await send({
        ...freshMessage,
        id: randomUUID(),
        from: "5511" + fresh.slice(5) + "@c.us",
      });
      assert.equal(
        await db.message.count({ where: { contactId: created.id } }),
        2,
      );
    } finally {
      await db.message.deleteMany({ where: { contactId: created.id } });
      await db.contact.delete({ where: { id: created.id } });
    }
  },
);
