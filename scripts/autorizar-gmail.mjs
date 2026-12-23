import { randomBytes, createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { once } from "node:events";

const email = "tecnologiacriarte@gmail.com";
const project = "c8203365-c5e5-4b3d-afd1-39fdccbc750f";
const windows = process.platform === "win32";
const exe = windows
  ? join(process.env.APPDATA, "npm/node_modules/@railway/cli/bin/railway.exe")
  : "railway";
const scope = "https://www.googleapis.com/auth/gmail.send";

function railway(args, input) {
  const r = spawnSync(exe, args, {
    input,
    encoding: "utf8",
    timeout: 60000,
    windowsHide: true,
  });
  if (r.status !== 0)
    throw Error("Confira a sessão e a instalação da CLI do Railway.");
  return r.stdout;
}
function browser(url) {
  const r = windows
    ? spawnSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "Start-Process -FilePath $env:CRIARTE_AUTH_URL",
        ],
        { windowsHide: true, env: { ...process.env, CRIARTE_AUTH_URL: url } },
      )
    : spawnSync(process.platform === "darwin" ? "open" : "xdg-open", [url]);
  if (r.status !== 0) throw Error("Não foi possível abrir o navegador.");
}

async function main() {
  const file = process.argv[2];
  if (!file || !existsSync(file))
    throw Error("Informe o caminho do JSON de aplicativo para computador.");
  const { client_id, client_secret } =
    JSON.parse(readFileSync(file, "utf8")).installed ?? {};
  if (!client_id?.endsWith(".apps.googleusercontent.com") || !client_secret)
    throw Error("Use o JSON de um cliente OAuth para computador.");
  const status = JSON.parse(railway(["status", "--json"]));
  if (status.id !== project)
    throw Error("Vincule o terminal ao projeto criarte-mvp.");
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const redirect_uri = "http://127.0.0.1:" + server.address().port + "/";
  let timer;
  try {
    const result = new Promise((resolve, reject) => {
      timer = setTimeout(
        () =>
          reject(Error("Tempo de autorização encerrado. Execute novamente.")),
        300000,
      );
      server.on("request", async (req, res) => {
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Referrer-Policy", "no-referrer");
        const url = new URL(req.url, redirect_uri);
        if (url.pathname !== "/" || url.searchParams.get("state") !== state) {
          res.writeHead(400);
          res.end("Pedido inválido.");
          return;
        }
        server.close();
        try {
          const code = url.searchParams.get("code");
          if (!code) throw Error("Autorização cancelada.");
          const token = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            body: new URLSearchParams({
              code,
              client_id,
              client_secret,
              redirect_uri,
              code_verifier: verifier,
              grant_type: "authorization_code",
            }),
            signal: AbortSignal.timeout(15000),
          });
          if (!token.ok) throw Error("O Google recusou a autorização.");
          const {
            access_token,
            refresh_token,
            scope: granted,
          } = await token.json();
          if (!granted?.split(" ").includes(scope))
            throw Error("É necessário permitir o envio de e-mails.");
          if (!refresh_token)
            throw Error("O Google não retornou a autorização de acesso offline.");
          const info = await fetch(
            "https://openidconnect.googleapis.com/v1/userinfo",
            {
              headers: { Authorization: "Bearer " + access_token },
              signal: AbortSignal.timeout(15000),
            },
          );
          if (!info.ok) throw Error("Não foi possível confirmar a conta.");
          const profile = await info.json();
          if (!profile.email_verified || profile.email !== email)
            throw Error("Selecione a conta da Criarte.");
          railway(
            [
              "variable",
              "set",
              "--project",
              project,
              "--environment",
              "production",
              "--service",
              "api",
              "--stdin",
              "GMAIL_OAUTH_JSON",
            ],
            JSON.stringify({ email, client_id, client_secret, refresh_token }),
          );
          res.end("Gmail da Criarte autorizado. Pode fechar esta janela.");
          resolve();
        } catch (e) {
          res.end("Não foi possível concluir. Consulte o terminal.");
          reject(e);
        }
      });
    });
    const query = new URLSearchParams({
      client_id,
      redirect_uri,
      response_type: "code",
      scope: "openid email " + scope,
      access_type: "offline",
      prompt: "consent select_account",
      login_hint: email,
      state,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    });
    console.log("Confirme a conta da Criarte no navegador.");
    browser("https://accounts.google.com/o/oauth2/v2/auth?" + query);
    await result;
    console.log("Gmail configurado no serviço api do Railway.");
  } finally {
    clearTimeout(timer);
    server.close();
  }
}
main().catch((e) => {
  console.error(e instanceof SyntaxError ? "JSON inválido." : e.message);
  process.exitCode = 1;
});
