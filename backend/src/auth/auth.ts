import {
  Body,
  Controller,
  Post,
  Get,
  Req,
  UseGuards,
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  SetMetadata,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Reflector } from "@nestjs/core";
import { IsEmail, IsString, MinLength } from "class-validator";
import { Role } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma.service";
import { Area, effective, Matrix } from "./areas";
export class LoginDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(8) password!: string;
}
export type Actor = {
  id: string;
  email: string;
  name: string;
  role: Role;
  access: Matrix;
};
export const RequireAccess = (module: Area, write = false) =>
  SetMetadata("access", { module, write });
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private db: PrismaService,
    private reflector: Reflector,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new UnauthorizedException();
    let sub: string, version: number;
    try {
      const claim = await this.jwt.verifyAsync(token);
      sub = claim.sub;
      version = claim.version ?? 0;
    } catch {
      throw new UnauthorizedException();
    }
    const user = await this.db.user.findUnique({
      where: { id: sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        active: true,
        invitationPending: true,
        sessionVersion: true,
        areaAccess: true,
      },
    });
    if (
      !user?.active ||
      user.invitationPending ||
      version !== user.sessionVersion
    )
      throw new UnauthorizedException();
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      access: effective(user),
    };
    const rule = this.reflector.get<{ module: Area; write: boolean }>(
      "access",
      ctx.getHandler(),
    );
    if (rule) {
      const level = req.user.access[rule.module];
      if (!level || level === "NENHUM" || (rule.write && level !== "EDITAR"))
        throw new ForbiddenException();
    }
    return true;
  }
}
@Controller("auth")
export class AuthController {
  constructor(
    private db: PrismaService,
    private jwt: JwtService,
  ) {}
  @Post("login") async login(@Body() dto: LoginDto) {
    const u = await this.db.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (
      !u?.active ||
      u.invitationPending ||
      !(await bcrypt.compare(dto.password, u.passwordHash))
    )
      throw new UnauthorizedException("Credenciais inválidas");
    return {
      accessToken: await this.jwt.signAsync({
        sub: u.id,
        version: u.sessionVersion,
      }),
      user: { id: u.id, email: u.email, name: u.name, role: u.role },
    };
  }
  @Get("me") @UseGuards(AuthGuard) me(@Req() req: { user: Actor }) {
    return req.user;
  }
}
