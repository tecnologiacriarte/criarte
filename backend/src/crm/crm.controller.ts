import { Req, Controller, Get, Post, Body, UseGuards } from "@nestjs/common";
import {
  IsString,
  IsOptional,
  IsEnum,
  MinLength,
  MaxLength,
} from "class-validator";
import { ContactKind } from "@prisma/client";
import { PrismaService } from "../prisma.service";
import { Actor, AuthGuard, RequireAccess } from "../auth/auth";
class ContactDto {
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
  @Post("contacts") @RequireAccess("contatos", true) create(
    @Body() dto: ContactDto,
  ) {
    return this.db.contact.create({ data: dto });
  }
  @Get("stages") @RequireAccess("funil") stages() {
    return this.db.stage.findMany({ orderBy: { position: "asc" } });
  }
  @Get("groups") @RequireAccess("contatos") groups() {
    return this.db.contactGroup.findMany();
  }
}
