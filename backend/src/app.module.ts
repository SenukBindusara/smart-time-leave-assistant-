import { Module } from "@nestjs/common";
import { AppController } from "./app.controller.js";
import { AuditModule } from "./common/audit.service.js";
import { AuthModule } from "./auth/auth.module.js";
import { DbModule } from "./db/db.module.js";

@Module({
  imports: [DbModule, AuthModule, AuditModule],
  controllers:[AppController],
})
export class AppModule{}
