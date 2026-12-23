import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  HttpCode,
  Injectable,
  Post,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma, Role } from "@prisma/client";
import {
  IsString,
  Matches,
  MaxLength,
  MinLength,
  isEmail,
} from "class-validator";
import { createHash, randomBytes } from "node:crypto";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma.service";
import { areas, effective, parseMatrix, presets } from "./areas";
import { GmailService } from "./gmail";
import type { Actor } from "./auth";

const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const day = 24 * 60 * 60 * 1000;
class AcceptInvitation {
  @Matches(/^[a-f0-9]{64}$/) token!: string;
  @IsString() @MinLength(12) @MaxLength(72) password!: string;
}
@Controller("auth")
export class InvitationController {
  constructor(private db: PrismaService) {}
  @Post("accept-invitation")
  @HttpCode(200)
  async accept(@Body() input: AcceptInvitation) {
    if (Buffer.byteLength(input.password) > 72)
      throw new BadRequestException("A senha ultrapassa 72 bytes.");
    const invalid = () =>
      new BadRequestException(
        "Convite inválido ou expirado. Solicite um novo convite à direção.",
      );
    const invitationHash = digest(input.token);
    const valid = () => ({
      invitationHash,
      active: true,
      invitationPending: true,
      invitationExpiresAt: { gt: new Date() },
    });
    if (
      !(await this.db.user.findFirst({ where: valid(), select: { id: true } }))
    )
      throw invalid();
    const passwordHash = await bcrypt.hash(input.password, 12);
    const result = await this.db.user.updateMany({
      where: valid(),
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        invitationPending: false,
        invitationHash: null,
        invitationExpiresAt: null,
        resetHash: null,
        resetExpiresAt: null,
      },
    });
    if (!result.count) throw invalid();
    return { ok: true };
  }
}

@Injectable()
export class TeamService {
  constructor(
    private db: PrismaService,
    private gmail: GmailService,
    private config: ConfigService,
  ) {}
  isMaster(actor: Actor) {
    return actor.role === Role.GESTOR;
  }
  isOwner(actor: Pick<Actor, "role" | "email">) {
    return (
      actor.role === "GESTOR" &&
      actor.email.toLowerCase() ===
        this.config.get<string>("ADMIN_EMAIL")?.trim().toLowerCase()
    );
  }
  async save(
    actor: Actor,
    id: string | undefined,
    input: Record<string, unknown>,
  ) {
    if (
      !this.isMaster(actor) ||
      actor.id === id ||
      input.action === "delete" ||
      "password" in input
    )
      throw new ForbiddenException();
    const token = randomBytes(32).toString("hex");
    const invitationHash = digest(token);
    const result = await this.db.$transaction(
      async (db) => {
        const current = id
          ? await db.user.findUniqueOrThrow({ where: { id } })
          : null;
        if (current && (current.id === actor.id || this.isOwner(current)))
          throw new ForbiddenException();
        const promote = input.action === "promote";
        if (
          promote &&
          (!current?.active ||
            current.invitationPending ||
            current.email !== input.email ||
            current.role === Role.GESTOR)
        )
          throw new ConflictException(
            "Atualize a lista e confira se a conta está ativa e o convite já foi aceito.",
          );
        const resend = input.action === "resend";
        if (resend && (!current?.active || !current.invitationPending))
          throw new ConflictException("O convite não está pendente.");
        if (
          resend &&
          current?.invitationSentAt &&
          Date.now() - current.invitationSentAt.getTime() < 60000
        )
          throw new ConflictException(
            "Aguarde um minuto antes de reenviar o convite.",
          );
        const source = (resend || promote) && current ? current : input;
        const name = typeof source.name === "string" ? source.name.trim() : "";
        const email =
          typeof source.email === "string"
            ? source.email.trim().toLowerCase()
            : "";
        const role = promote ? Role.GESTOR : source.role;
        const active =
          promote || resend || input.active === "true" || input.active === true;
        if (
          !name ||
          name.length > 160 ||
          !isEmail(email) ||
          email.length > 254 ||
          (!active && input.active !== "false" && input.active !== false)
        )
          throw new BadRequestException("Confira os dados do usuário.");
        if (
          role !== Role.GESTOR &&
          role !== Role.COMERCIAL &&
          role !== Role.SECRETARIA &&
          role !== Role.VISUALIZACAO
        )
          throw new BadRequestException(
            "Escolha Master, Comercial, Secretaria ou Visualização.",
          );
        const previous = current ? effective(current) : null;
        const areaAccess =
          role === Role.GESTOR
            ? presets.GESTOR
            : !resend && input.areaAccess !== undefined
              ? parseMatrix(input.areaAccess)
              : previous && current?.role === role
                ? previous
                : presets[role];
        const invitationPending =
          !current || current.invitationPending || email !== current.email;
        const send =
          active &&
          invitationPending &&
          (resend ||
            !current?.active ||
            email !== current.email ||
            (role === Role.GESTOR && current.role !== role));
        const invalidate =
          current &&
          (email !== current.email ||
            current.role !== role ||
            current.active !== active ||
            areas.some((a) => areaAccess[a] !== previous?.[a]));
        const data = {
          name,
          email,
          role: role as Role,
          areaAccess,
          active,
          invitationPending,
          ...(invalidate
            ? {
                sessionVersion: { increment: 1 },
                resetHash: null,
                resetExpiresAt: null,
              }
            : {}),
          ...(!active
            ? {
                invitationHash: null,
                invitationExpiresAt: null,
                invitationSentAt: null,
              }
            : send
              ? {
                  invitationHash,
                  invitationExpiresAt: new Date(Date.now() + day),
                  invitationSentAt: null,
                }
              : {}),
        };
        if (current) await db.user.update({ where: { id: current.id }, data });
        else
          await db.user.create({
            data: { ...data, sessionVersion: 0, passwordHash: "" },
          });
        return {
          send,
          email,
          promoted:
            active &&
            !invitationPending &&
            role === Role.GESTOR &&
            current?.role !== role,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (result.promoted)
      return {
        ok: true,
        notice:
          "Acesso Master concedido. A pessoa precisa entrar novamente para acessar Usuários e permissões.",
      };
    if (!result.send) return { ok: true };
    // O envio externo ocorre depois do commit. Em caso de falha, a direção pode reenviar.
    try {
      const origin =
        this.config.get<string>("WEB_ORIGIN") || "http://localhost:5173";
      const link = new URL("/#convite/" + token, origin);
      await this.gmail.invite(result.email, link.href);
    } catch {
      await this.db.user.updateMany({
        where: { invitationHash },
        data: { invitationHash: null, invitationExpiresAt: null },
      });
      return {
        ok: true,
        notice:
          "Cadastro salvo, mas o envio falhou. Confira o e-mail e use Reenviar convite.",
      };
    }
    await this.db.user.updateMany({
      where: { invitationHash },
      data: { invitationSentAt: new Date() },
    });
    return {
      ok: true,
      notice:
        "Convite enviado para " +
        result.email +
        ". O link é válido por 24 horas.",
    };
  }
}
