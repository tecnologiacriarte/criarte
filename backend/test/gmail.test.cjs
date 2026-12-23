const { test } = require("node:test");
const assert = require("node:assert/strict");
const { GmailService, recoveryMessage } = require("../dist/auth/gmail");
const email = "tecnologiacriarte@gmail.com";
const config = {
  get: () =>
    JSON.stringify({
      email,
      client_id: "id",
      client_secret: "secret",
      refresh_token: "refresh",
    }),
};

test("só aceita o remetente da escola e impede injeção de cabeçalhos", () => {
  assert.throws(() =>
    new GmailService({ get: () => undefined }).requireConfigured(),
  );
  assert.throws(() =>
    recoveryMessage(email, "a@example.org\r\nCc: b@example.org", "123456"),
  );
});
test("renova o acesso e envia o código ao destinatário em uma mensagem MIME", async (t) => {
  const mock = t.mock.method(global, "fetch", async (url, options) => {
    if (url === "https://oauth2.googleapis.com/token") {
      assert.equal(options.body.get("refresh_token"), "refresh");
      assert.equal(options.body.get("grant_type"), "refresh_token");
      return Response.json({ access_token: "temporary" });
    }
    assert.equal(
      url,
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    );
    assert.equal(options.headers.Authorization, "Bearer temporary");
    const raw = JSON.parse(options.body).raw;
    assert.match(raw, /^[A-Za-z0-9_-]+$/);
    const [headers, body] = Buffer.from(raw, "base64url")
      .toString()
      .split("\r\n\r\n");
    assert(headers.includes("<" + email + ">"));
    assert(headers.includes("To: <recipient@example.org>"));
    assert(!headers.includes("004072"));
    assert.match(Buffer.from(body, "base64").toString(), /004072/);
    return Response.json({ id: "ok" });
  });
  await new GmailService(config).sendCode("recipient@example.org", "004072");
  assert.equal(mock.mock.callCount(), 2);
});
