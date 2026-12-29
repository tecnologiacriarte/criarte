import {
  Req,
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  ConflictException,
} from "@nestjs/common";
import { contactPhone, duplicatePhone } from "./contact";
import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  MinLength,
  MaxLength,
} from "class-validator";
import { ContactKind, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma.service";
import { Actor, AuthGuard, RequireAccess } from "../auth/auth";
class ContactDto {
  @IsOptional() @IsEmail() @MaxLength(254) email?: string;
  @IsOptional() @IsString() @MaxLength(5000) notes?: string;
  @IsOptional() @IsString() @MaxLength(160) source?: string;
  @IsString() @MinLength(1) name!: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEnum(ContactKind) kind?: ContactKind;
}
@Controller("crm")
@UseGuards(AuthGuard)
export class CrmController {
  constructor(private db: PrismaService) {}
  @Get("contacts") @RequireAccess("contatos") async contacts(
    @Req() req: { user: Actor },
  ) {
    const contacts = await this.db.contact.findMany({
      include: { children: true, groups: true },
      take: 100,
      orderBy: { createdAt: "desc" },
    });
    return req.user.access.funil === "NENHUM"
      ? contacts.map(({ stageId, ...c }) => c)
      : contacts;
  }
  @Post("contacts") @RequireAccess("contatos", true) async create(
    @Body() dto: ContactDto,
  ) {
    try {
      return await this.db.contact.create({
        data: { ...dto, kind: "LEAD", phone: contactPhone(dto.phone) },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException(duplicatePhone);
      throw error;
    }
  }
  @Get("stages") @RequireAccess("funil") stages() {
    return this.db.stage.findMany({ orderBy: { position: "asc" } });
  }
  @Get("groups") @RequireAccess("contatos") groups() {
    return this.db.contactGroup.findMany();
  }
}
