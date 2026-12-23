import { Controller, Get, UseGuards } from "@nestjs/common";
import { PrismaService } from "../prisma.service";
import { AuthGuard, RequireAccess } from "../auth/auth";
@Controller("admin")
@UseGuards(AuthGuard)
export class AdminController {
  constructor(private db: PrismaService) {}
  @Get("classrooms") @RequireAccess("cadastros") async classrooms() {
    const rows = await this.db.classroom.findMany({
      include: {
        _count: { select: { students: { where: { status: "MATRICULADO" } } } },
        teachers: true,
      },
    });
    return rows.map((r) => ({
      ...r,
      occupied: r._count.students,
      available: Math.max(0, r.capacity - r._count.students),
    }));
  }
  @Get("products") @RequireAccess("cadastros") products() {
    return this.db.product.findMany();
  }
}
