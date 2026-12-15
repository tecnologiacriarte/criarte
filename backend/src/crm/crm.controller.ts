import {Controller,Get,Post,Body,UseGuards} from '@nestjs/common';
import {IsString,IsOptional,IsEnum,MinLength} from 'class-validator';
import {ContactKind} from '@prisma/client';
import {PrismaService} from '../prisma.service';
import {AuthGuard,RequireAccess} from '../auth/auth';
class ContactDto{@IsString() @MinLength(1) name!:string;@IsOptional() @IsString() phone?:string;@IsOptional() @IsEnum(ContactKind) kind?:ContactKind;}
@Controller('crm') @UseGuards(AuthGuard) export class CrmController{constructor(private db:PrismaService){} @Get('contacts') @RequireAccess('CRM') contacts(){return this.db.contact.findMany({include:{children:true,groups:true,stage:true},take:100,orderBy:{createdAt:'desc'}})} @Post('contacts') @RequireAccess('CRM',true) create(@Body() dto:ContactDto){return this.db.contact.create({data:dto})} @Get('stages') @RequireAccess('CRM') stages(){return this.db.stage.findMany({orderBy:{position:'asc'}})} @Get('groups') @RequireAccess('CRM') groups(){return this.db.contactGroup.findMany()} }
