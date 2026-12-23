import { WorkspaceController } from "./workspace.controller";
import { WhatsAppController } from "./integrations/whatsapp";
import { Module, Controller, Get } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PrismaService } from "./prisma.service";
import { AuthController, AuthGuard } from "./auth/auth";
import { RecoveryController } from "./auth/recovery";
import { GmailService } from "./auth/gmail";
import { InvitationController, TeamService } from "./auth/invitations";
import { CrmController } from "./crm/crm.controller";
import { AdminController } from "./admin/admin.controller";
@Controller("health")
class HealthController {
  @Get() health() {
    return { status: "ok" };
  }
}
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>("JWT_SECRET");
        if (!secret || secret.length < 32)
          throw new Error("JWT_SECRET deve ter ao menos 32 caracteres");
        return { secret, signOptions: { expiresIn: "1h" } };
      },
    }),
  ],
  controllers: [
    WhatsAppController,
    WorkspaceController,
    HealthController,
    AuthController,
    RecoveryController,
    InvitationController,
    CrmController,
    AdminController,
  ],
  providers: [PrismaService, AuthGuard, GmailService, TeamService],
})
export class AppModule {}
