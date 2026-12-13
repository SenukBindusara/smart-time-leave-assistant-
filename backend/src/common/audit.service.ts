import { Global, Inject, Injectable, Module } from '@nestjs/common';
import { DB, type DataBase } from '../db/db.module.js';
import { auditLogs } from '../db/schema.js';

@Injectable()
export class AuditService {
  constructor(@Inject(DB) private readonly db: DataBase) {}

  // Append-only: we only ever insert into audit_logs, never update or delete.
  async log(entry: {
    actorId: string;
    action: string;
    entity: string;
    entityId?: string;
    oldValue?: unknown;
    newValue?: unknown;
  }) {
    await this.db.insert(auditLogs).values(entry);
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}