import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

type Credentials = {
  client_id: string;
  client_secret: string;
  refresh_token: string;
  email: string;
};

function encode(value: string) {
  return Buffer.from(value, "utf8").toString("base64");
}

export function recoveryMessage(from: string, to: string, code: string) {
  if (/[\r\n]/.test(from + to) || !/^\d{6}$/.test(code))
    throw Error("Mensagem inválida");
  const text = [
    "Criarte Gestão",
    "",
    "Seu código de segurança para redefinir a senha é " + code + ".",
    "",
    "Ele vale por 10 minutos e só pode ser usado uma vez.",
    "Não compartilhe este código. Se você não solicitou a troca, ignore esta mensagem. Sua senha continua a mesma.",
  ].join("\r\n");
  return messageBody(from, to, "Código para redefinir sua senha", text);
}
function messageBody(from: string, to: string, subject: string, text: string) {
  if (/[\r\n]/.test(from + to)) throw Error("Endereço inválido");
  const message = [
    "From: =?UTF-8?B?" + encode("Criarte Gestão") + "?= <" + from + ">",
    "To: <" + to + ">",
    "Subject: =?UTF-8?B?" + encode(subject) + "?=",
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    encode(text)
      .match(/.{1,76}/g)!
      .join("\r\n"),
    "",
  ].join("\r\n");
  return Buffer.from(message).toString("base64url");
}

@Injectable()
export class GmailService {
  private logger = new Logger(GmailService.name);
  private credentials?: Credentials;
  constructor(config: ConfigService) {
    const raw = config.get<string>("GMAIL_OAUTH_JSON");
    if (!raw) return;
    try {
      const c = JSON.parse(raw);
      if (
        c.email !== "tecnologiacriarte@gmail.com" ||
        ![c.client_id, c.client_secret, c.refresh_token].every(
          (s) => typeof s === "string" && s.trim(),
        )
      )
        throw Error();
      this.credentials = c;
    } catch {
      this.logger.error(
        "Configuração inválida do Gmail. Refaça a autorização.",
      );
    }
  }
  requireConfigured() {
    if (!this.credentials)
      throw new ServiceUnavailableException("Envio de e-mail indisponível.");
  }
  async sendCode(to: string, code: string) {
    this.requireConfigured();
    await this.send(recoveryMessage(this.credentials!.email, to, code));
  }
  async invite(to: string, link: string) {
    this.requireConfigured();
    await this.send(
      messageBody(
        this.credentials!.email,
        to,
        "Convite para a equipe da Criarte",
        [
          "Você recebeu um convite da direção da Escola Criarte.",
          "Para acessar o Criarte Gestão, defina sua senha pelo link abaixo.",
          link,
          "Este link é individual, vale por 24 horas e só funciona uma vez. Se você não esperava este convite, ignore a mensagem.",
        ].join("\r\n\r\n"),
      ),
    );
  }
  private async send(raw: string) {
    this.requireConfigured();
    const { client_id, client_secret, refresh_token } = this.credentials!;
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id,
        client_secret,
        refresh_token,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!token.ok) {
      this.logger.error(
        "Falha na autorização do Gmail (HTTP " + token.status + ").",
      );
      throw Error();
    }
    const { access_token } = (await token.json()) as { access_token?: string };
    if (!access_token) throw Error();
    const response = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + access_token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ raw }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok) {
      this.logger.error(
        "Falha no envio pelo Gmail (HTTP " + response.status + ").",
      );
      throw Error();
    }
  }
}
