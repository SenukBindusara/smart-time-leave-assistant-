import { Controller, Get, Inject, Module } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module.js';
import { projects } from '../db/schema.js';

// Small module: one controller, no service needed yet.
@Controller('projects')
export class ProjectsController {
  constructor(@Inject(DB) private readonly db: Database) {}

  // Used by the "project" drop-down on the My week screen
  @Get()
  list() {
    return this.db
      .select({ id: projects.id, code: projects.code, name: projects.name })
      .from(projects)
      .where(eq(projects.active, true))
      .orderBy(asc(projects.code));
  }
}

@Module({ controllers: [ProjectsController] })
export class ProjectsModule {}