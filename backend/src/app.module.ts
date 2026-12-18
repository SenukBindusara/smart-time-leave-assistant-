import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { AuditModule } from './common/audit.service.js';
import { MailModule } from './common/mail.service.js';
import { DbModule } from './db/db.module.js';
import { LeaveModule } from './leave/leave.module.js';
import { ProjectsModule } from './project/projects.modue.js';
import { SettingsModule } from './settings/settings.module.js';
import { TimesheetsModule } from './timesheets/timesheets.module.js';
// The root module: every feature adds its module to "imports".
@Module({
  imports: [
    DbModule,
    AuditModule,
    MailModule,
    AuthModule,
    SettingsModule,
    ProjectsModule,
    TimesheetsModule,
    LeaveModule,
  ],
  controllers: [AppController],
})
export class AppModule { }