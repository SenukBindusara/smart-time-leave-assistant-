import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { AuditModule } from './common/audit.service.js';
import { DbModule } from './db/db.module.js';
import { ProjectsModule } from './project/projects.modue.js';
import { SettingsModule } from './settings/settings.module.js';
import { TimesheetsModule } from './timesheets/timesheets.module.js';

// The root module: every feature adds its module to "imports".
@Module({
  imports: [DbModule, AuditModule, AuthModule, SettingsModule, TimesheetsModule, ProjectsModule],
  controllers: [AppController],
})
export class AppModule {}