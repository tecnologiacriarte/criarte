import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Logger,
  Post,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma.service";
import { GmailService } from "./gmail";

class RequestCode {
  @IsEmail() @MaxLength(254) email!: string;
}
class ResetPassword extends RequestCode {
  @Matches(/^\d{6}$/) code!: string;
  @IsString() @MinLength(12) @MaxLength(72) password!: string;
}
const minute = 60000;
const invalid = () =>
  new BadRequestException(
    "Código inválido ou expirado. Solicite um novo código se necessário.",
  );

@Controller("auth")
export class RecoveryController {
  private logger = new Logger(RecoveryController.name);
  constructor(
    private db: PrismaService,
    private config: ConfigService,
    private gmail: GmailService,
  ) {}
  private digest(id: string, code: string, sentAt: Date) {
    return createHmac("sha256", this.config.getOrThrow<string>("JWT_SECRET"))
      .update(["password-reset", id, sentAt.toISOString(), code].join(":"))
      .digest("hex");
  }

  @Post("forgot-password")
  @HttpCode(202)
  request(@Body() input: RequestCode) {
    this.gmail.requireConfigured();
    // Não revelar a existência da conta pelo tempo de envio ou pelas respostas do provedor.
    void this.send(input.email.toLowerCase()).catch(() =>
      this.logger.error("Falha ao processar a recuperação de senha."),
    );
    return { ok: true };
  }

  private async send(email: string) {
    const user = await this.db.user.findUnique({ where: { email } });
    if (!user?.active || user.invitationPending) return;
    const now = new Date();
    const newWindow =
      !user.resetWindow || +now - +user.resetWindow >= 60 * minute;
    if (
      (user.resetSentAt && +now - +user.resetSentAt < minute) ||
      (!newWindow && user.resetCount >= 5)
    )
      return;
    const code = randomInt(1000000).toString().padStart(6, "0");
    const resetHash = this.digest(user.id, code, now);
    const reserved = await this.db.user.updateMany({
      where: {
        id: user.id,
        active: true,
        email,
        sessionVersion: user.sessionVersion,
        resetSentAt: user.resetSentAt,
      },
      data: {
        resetHash,
        resetExpiresAt: new Date(+now + 10 * minute),
        resetSentAt: now,
        resetAttempts: 0,
        resetWindow: newWindow ? now : user.resetWindow,
        resetCount: newWindow ? 1 : user.resetCount + 1,
      },
    });
    if (!reserved.count) return;
    try {
      await this.gmail.sendCode(email, code);
    } catch {
      await this.db.user.updateMany({
        where: { id: user.id, resetHash },
        data: { resetHash: null, resetExpiresAt: null },
      });
      throw Error();
    }
  }

  @Post("reset-password")
  @HttpCode(200)
  async reset(@Body() input: ResetPassword) {
    if (Buffer.byteLength(input.password) > 72)
      throw new BadRequestException("A senha ultrapassa 72 bytes.");
    const email = input.email.toLowerCase();
    const u = await this.db.user.findUnique({ where: { email } });
    if (
      !u?.active ||
      u.invitationPending ||
      !u.resetHash ||
      !u.resetSentAt ||
      !u.resetExpiresAt ||
      +u.resetExpiresAt <= Date.now() ||
      u.resetAttempts >= 5
    )
      throw invalid();
    const current = {
      id: u.id,
      email,
      active: true,
      resetHash: u.resetHash,
      sessionVersion: u.sessionVersion,
      resetAttempts: { lt: 5 },
    };
    const digest = this.digest(u.id, input.code, u.resetSentAt);
    if (!timingSafeEqual(Buffer.from(digest), Buffer.from(u.resetHash))) {
      await this.db.user.updateMany({
        where: current,
        data: { resetAttempts: { increment: 1 } },
      });
      throw invalid();
    }
    const passwordHash = await bcrypt.hash(input.password, 12);
    // A troca e o consumo do código precisam vencer a mesma atualização condicional.
    const changed = await this.db.user.updateMany({
      where: { ...current, resetExpiresAt: { gt: new Date() } },
      data: {
        passwordHash,
        sessionVersion: { increment: 1 },
        resetHash: null,
        resetExpiresAt: null,
        resetAttempts: 0,
      },
    });
    if (!changed.count) throw invalid();
    return { ok: true };
  }
}
