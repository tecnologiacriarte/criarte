import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  Headers,
  HttpCode,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ConfigService } from "@nestjs/config";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Actor, AuthGuard, RequireAccess } from "../auth/auth";
import { TeamService } from "../auth/invitations";
import { PrismaService } from "../prisma.service";
import { onConversation } from "../crm/reminder-rules";

type Session = { status: string; me?: { id: string } };
type Attachment = { originalname: string; buffer: Buffer };
const fileTypes = [
  { mime: "image/jpeg", ext: /\.jpe?g$/i, magic: "ffd8ff" },
  { mime: "image/png", ext: /\.png$/i, magic: "89504e470d0a1a0a" },
  { mime: "application/pdf", ext: /\.pdf$/i, magic: "255044462d" },
];
function attachment({ originalname, buffer }: Attachment) {
  const filename = originalname.replace(/[\x00-\x1f/\\]/g, "_").slice(-160);
  const type = fileTypes.find(
    ({ ext, magic }) =>
      ext.test(filename) &&
      buffer.subarray(0, 8).toString("hex").startsWith(magic),
  );
  if (!type)
    throw new BadRequestException(
      "Anexe uma imagem JPG, PNG ou um documento PDF válido.",
    );
  return { filename, mimetype: type.mime, data: buffer.toString("base64") };
}
type Event = {
  session: string;
  event: string;
  me?: Session["me"];
  payload?: {
    id: string;
    from: string;
    fromMe: boolean;
    body?: string;
    hasMedia?: boolean;
  };
};
const direct = (jid?: string) =>
  jid?.match(/^(\d{7,15})(?::\d+)?@(?:c\.us|s\.whatsapp\.net)$/)?.[1];
function variants(phone: string) {
  const numbers = [phone];
  // Algumas contas brasileiras ainda usam o identificador anterior ao nono dígito.
  if (/^55\d{2}9[6-9]\d{7}$/.test(phone))
    numbers.push(phone.slice(0, 4) + phone.slice(5));
  if (/^55\d{2}[6-9]\d{7}$/.test(phone))
    numbers.push(phone.slice(0, 4) + "9" + phone.slice(4));
  return numbers;
}
function matches(expected: string, me?: Session["me"]) {
  return variants(expected).includes(direct(me?.id) || "");
}

@Controller("whatsapp")
export class WhatsAppController {
  constructor(
    private db: PrismaService,
    private config: ConfigService,
    private team: TeamService,
  ) {}
  private get url() {
    return this.config.get<string>("WAHA_URL")?.replace(/\/+$/, "");
  }
  private get key() {
    return this.config.get<string>("WAHA_API_KEY");
  }
  private get secret() {
    return this.config.get<string>("WAHA_WEBHOOK_SECRET");
  }
  private get enabled() {
    return !!(this.url && this.key && this.secret);
  }
  private async call<T>(
    path: string,
    body?: object,
    timeout = 6000,
  ): Promise<T | null> {
    try {
      const res = await fetch(this.url + "/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          "X-Api-Key": this.key!,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeout),
        redirect: "error",
      });
      if (res.status === 404 && !body) return null;
      if (res.ok) return res.status === 204 ? null : await res.json();
    } catch {}
    throw new ServiceUnavailableException(
      "WAHA indisponível. Tente novamente.",
    );
  }
  private connection() {
    return this.db.whatsAppConnection.findUnique({ where: { id: "default" } });
  }
  @Get()
  @UseGuards(AuthGuard)
  @Header("Cache-Control", "no-store")
  async status(@Req() req: { user: Actor }) {
    if (!this.team.isMaster(req.user)) throw new ForbiddenException();
    const link = await this.connection();
    if (!this.enabled) return { state: "DISABLED", phone: link?.phone };
    if (!link) {
      if (!(await this.call("server/version")))
        throw new ServiceUnavailableException();
      return { state: "NEW" };
    }
    const { phone } = link;
    const session = await this.call<Session>("sessions/default");
    if (session?.status === "WORKING")
      return {
        phone,
        state: matches(phone, session.me) ? "CONNECTED" : "MISMATCH",
      };
    if (session?.status === "SCAN_QR_CODE") {
      const qr = await this.call<{ data: string }>("default/auth/qr");
      if (qr?.data) return { phone, state: "QR", qr: qr.data };
    }
    return {
      phone,
      state: session?.status === "STARTING" ? "STARTING" : "OFFLINE",
    };
  }
  @Post("connect")
  @UseGuards(AuthGuard)
  async connect(
    @Req() req: { user: Actor },
    @Body() body: { phone?: string; reset?: boolean },
  ) {
    if (!this.team.isMaster(req.user)) throw new ForbiddenException();
    if (!this.enabled) throw new ServiceUnavailableException();
    const value = typeof body?.phone === "string" ? body.phone.trim() : "";
    let phone = value.replace(/\D/g, "");
    if (!value.startsWith("+") && [10, 11].includes(phone.length))
      phone = "55" + phone;
    if (
      !/^\+?[\d ()-]+$/.test(value) ||
      !/^([1-9]\d{7,14})$/.test(phone) ||
      (phone.startsWith("55") && !/^55[1-9]\d{9,10}$/.test(phone))
    )
      throw new BadRequestException("Informe o número com DDD.");
    const existing = await this.connection();
    const session = await this.call<Session>("sessions/default");
    if (body.reset === true && existing && session) {
      await this.call("sessions/default/logout", {});
    } else if (session?.status === "WORKING" && !matches(phone, session.me)) {
      throw new BadRequestException(
        "Desvincule o aparelho atual antes de trocar o número.",
      );
    }
    if (!session)
      await this.call("sessions", {
        name: "default",
        start: true,
        config: { ignore: { groups: true, status: true, channels: true } },
      });
    else if (body.reset === true || session.status === "FAILED")
      await this.call("sessions/default/restart", {});
    else if (session.status === "STOPPED")
      await this.call("sessions/default/start", {});
    await this.db.whatsAppConnection.upsert({
      where: { id: "default" },
      create: { phone },
      update: { phone },
    });
    return { ok: true };
  }
  @Post("send")
  @UseGuards(AuthGuard)
  @RequireAccess("atendimento", true)
  @UseInterceptors(
    FileInterceptor("file", {
      limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 3,
        fieldSize: 24000,
      },
    }),
  )
  async send(
    @Req() { user }: { user: Actor },
    @Body()
    body: { contactId?: string; text?: string; lastIncomingId?: string },
    @UploadedFile() upload?: Attachment,
  ) {
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const file = upload && attachment(upload);
    if (
      typeof body?.contactId !== "string" ||
      !body.contactId ||
      (!text && !file) ||
      text.length > (file ? 1024 : 4096)
    )
      throw new BadRequestException(
        "Confira o contato, a mensagem e o tamanho da legenda.",
      );
    if (!this.enabled)
      throw new ServiceUnavailableException("WhatsApp não configurado.");
    const contact = await this.db.contact.findUnique({
      where: { id: body.contactId },
    });
    if (!contact) throw new BadRequestException("Contato não encontrado.");
    const raw = contact.phone?.trim() || "";
    let phone = raw.replace(/\D/g, "");
    if (!raw.startsWith("+") && [10, 11].includes(phone.length))
      phone = "55" + phone;
    const chatId =
      contact.whatsappLid && /^\d+@lid$/.test(contact.whatsappLid)
        ? contact.whatsappLid
        : /^\+?[\d ().-]+$/.test(raw) && /^[1-9]\d{6,14}$/.test(phone)
          ? phone + "@c.us"
          : null;
    if (!chatId)
      throw new BadRequestException(
        "Cadastre um telefone com DDD para este contato.",
      );
    const link = await this.connection();
    const session = link && (await this.call<Session>("sessions/default"));
    if (
      !link ||
      session?.status !== "WORKING" ||
      !matches(link.phone, session.me)
    )
      throw new ServiceUnavailableException(
        "Peça ao Master para verificar a conexão do WhatsApp da escola.",
      );

    const image = file?.mimetype.startsWith("image/");
    const path = file ? (image ? "sendImage" : "sendFile") : "sendText";
    const result = await this.call<{ id: string }>(
      path,
      {
        session: "default",
        chatId,
        ...(file ? { file, caption: text } : { text }),
      },
      25000,
    ).catch(() => null);
    if (typeof result?.id !== "string" || !result.id)
      throw new ServiceUnavailableException(
        "Envio não confirmado. Confira o WhatsApp antes de reenviar.",
      );

    const content = file
      ? [`[${image ? "Imagem" : "Documento"}] ${file.filename}`, text]
          .filter(Boolean)
          .join("\n")
      : text;
    try {
      await this.db.$transaction(async (db) => {
        const message = await db.message.create({
          data: {
            contactId: contact.id,
            direction: "SAIDA",
            status: "WHATSAPP",
            authorId: user.id,
            authorName: user.name,
            body: content,
            externalId: "waha:" + result.id,
          },
        });
        // Não marcar como lidas mensagens que chegaram durante o envio.
        if (typeof body.lastIncomingId === "string" && body.lastIncomingId) {
          const incoming = { contactId: contact.id, direction: "ENTRADA" };
          const seen = await db.message.findFirst({
            where: { ...incoming, id: body.lastIncomingId },
          });
          if (seen)
            await db.message.updateMany({
              where: {
                ...incoming,
                readAt: null,
                createdAt: { lte: seen.createdAt },
              },
              data: { readAt: new Date() },
            });
        }
        await onConversation(db, message);
      });
    } catch {
      throw new ServiceUnavailableException(
        "WhatsApp aceitou o envio, mas o histórico não foi salvo. Não reenvie.",
      );
    }
    return { ok: true };
  }

  @Post("webhook")
  @HttpCode(200)
  async receive(
    @Req() req: { rawBody?: Buffer },
    @Headers("x-webhook-hmac") signature: string,
    @Body() event: Event,
  ) {
    if (
      !this.enabled ||
      !req.rawBody ||
      !/^[0-9a-f]{128}$/i.test(signature || "") ||
      !timingSafeEqual(
        createHmac("sha512", this.secret!).update(req.rawBody).digest(),
        Buffer.from(signature, "hex"),
      )
    )
      throw new UnauthorizedException();
    const p = event?.payload;
    if (
      event?.session !== "default" ||
      event.event !== "message" ||
      p?.fromMe !== false ||
      !p.id ||
      typeof p.id !== "string" ||
      typeof p.from !== "string"
    )
      return;
    const link = await this.connection();
    if (!link || !matches(link.phone, event.me)) return;
    const lid = /^\d+@lid$/.test(p.from) ? p.from : null;
    let number = direct(p.from);
    if (lid) {
      try {
        number = direct(
          (await this.call<{ pn: string }>("default/lids/" + lid))?.pn,
        );
      } catch {
        /* Preserve a conversa pelo identificador privado. */
      }
    }
    if (!number && !lid) return;
    const body =
      (typeof p.body === "string" && p.body.trim()) ||
      (p.hasMedia
        ? "[Mídia recebida no WhatsApp]"
        : "[Mensagem sem texto no WhatsApp]");
    const externalId = "waha:" + p.id;
    await this.db.$transaction(async (db) => {
      if (await db.message.findUnique({ where: { externalId } })) return;
      const international = number ? "+" + number : undefined;
      const found = lid
        ? await db.contact.findUnique({ where: { whatsappLid: lid } })
        : null;
      const [known] =
        !found?.phone && international
          ? await db.$queryRaw<
              { id: string }[]
            >`SELECT id FROM "Contact" WHERE contact_phone_key(phone) = contact_phone_key(${international})
              ORDER BY (phone = ${international}) DESC,
                (regexp_replace(phone, '[^0-9]', '', 'g') = ${number}) DESC, id LIMIT 1`
          : [];
      const contact =
        found ||
        known ||
        (await db.contact.upsert({
          where: international
            ? { phone: international }
            : { whatsappLid: lid! },
          create: {
            name: number ? "+" + number : "Contato do WhatsApp",
            phone: international,
            whatsappLid: lid,
            source: "WhatsApp",
          },
          update: {},
        }));
      if (lid && known && !found)
        await db.contact.update({
          where: { id: contact.id },
          data: { whatsappLid: lid },
        });
      if (found && !found.phone && international && !known)
        await db.contact.update({
          where: { id: found.id },
          data: { phone: international },
        });
      const result = await db.message.createMany({
        data: [
          {
            externalId,
            contactId: contact.id,
            direction: "ENTRADA",
            status: "WHATSAPP",
            body,
          },
        ],
        skipDuplicates: true,
      });
      if (result.count)
        await onConversation(db, {
          contactId: contact.id,
          direction: "ENTRADA",
          createdAt: new Date(),
        });
    });
    return { ok: true };
  }
}
