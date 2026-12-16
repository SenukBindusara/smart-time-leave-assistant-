import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { addDays, mondayOf } from '../common/dates.js';
import { AuditService } from '../common/audit.service.js';
import { DB, type Database } from '../db/db.module.js';
import { projects, timeEntries, timesheets, users } from '../db/schema.js';

// Entries can only change while the week is a draft or was sent back.
const EDITABLE = ['draft', 'returned'];

@Injectable()
export class TimesheetsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  // GET /timesheets?week=2026-12-07
  // Finds the user's timesheet for that week, or creates an empty draft.
  async getWeek(userId: string, anyDateInWeek: string) {
    const weekStart = mondayOf(anyDateInWeek);

    // "onConflictDoNothing" = if the row already exists, do not fail
    await this.db.insert(timesheets).values({ userId, weekStart }).onConflictDoNothing();

    const [sheet] = await this.db
      .select()
      .from(timesheets)
      .where(and(eq(timesheets.userId, userId), eq(timesheets.weekStart, weekStart)));

    return this.withEntries(sheet);
  }

  async withEntries(sheet: typeof timesheets.$inferSelect) {
    const entries = await this.db
      .select({
        id: timeEntries.id,
        workDate: timeEntries.workDate,
        hours: timeEntries.hours,
        source: timeEntries.source,
        status: timeEntries.status,
        confidence: timeEntries.confidence,
        note: timeEntries.note,
        projectId: timeEntries.projectId,
        projectCode: projects.code,
        projectName: projects.name,
        leaveRequestId: timeEntries.leaveRequestId,
      })
      .from(timeEntries)
      .leftJoin(projects, eq(timeEntries.projectId, projects.id))
      .where(eq(timeEntries.timesheetId, sheet.id))
      .orderBy(asc(timeEntries.workDate));
    return { ...sheet, weekEnd: addDays(sheet.weekStart, 6), entries };
  }

  // Loads a timesheet and checks the user owns it
  private async ownSheet(userId: string, timesheetId: string) {
    const [sheet] = await this.db.select().from(timesheets).where(eq(timesheets.id, timesheetId));
    if (!sheet) throw new NotFoundException('Timesheet not found');
    if (sheet.userId !== userId) throw new ForbiddenException('Not your timesheet');
    return sheet;
  }

  private assertEditable(sheet: typeof timesheets.$inferSelect) {
    if (!EDITABLE.includes(sheet.status)) {
      throw new BadRequestException(`This week is ${sheet.status} and cannot be changed`);
    }
  }

  // POST /timesheets/:id/entries
  async addEntry(
    userId: string,
    timesheetId: string,
    body: { projectId: string; workDate: string; hours: number; note?: string },
  ) {
    const sheet = await this.ownSheet(userId, timesheetId);
    this.assertEditable(sheet);
    if (body.workDate < sheet.weekStart || body.workDate > addDays(sheet.weekStart, 6)) {
      throw new BadRequestException('The date is not in this week');
    }
    const [entry] = await this.db
      .insert(timeEntries)
      .values({ ...body, timesheetId, source: 'manual', status: 'confirmed' })
      .returning();
    return entry;
  }

  // Loads an entry together with its timesheet and checks ownership
  private async ownEntry(userId: string, entryId: string) {
    const [row] = await this.db
      .select({ entry: timeEntries, sheet: timesheets })
      .from(timeEntries)
      .innerJoin(timesheets, eq(timeEntries.timesheetId, timesheets.id))
      .where(eq(timeEntries.id, entryId));
    if (!row) throw new NotFoundException('Entry not found');
    if (row.sheet.userId !== userId) throw new ForbiddenException('Not your entry');
    this.assertEditable(row.sheet);
    if (row.entry.source === 'leave') {
      throw new BadRequestException('Leave entries are locked. Cancel the leave instead.');
    }
    return row.entry;
  }

  // PATCH /time-entries/:id  (edit hours/project, or confirm a suggestion)
  async updateEntry(
    userId: string,
    entryId: string,
    body: { projectId?: string; hours?: number; note?: string; status?: 'confirmed' },
  ) {
    await this.ownEntry(userId, entryId);
    const [entry] = await this.db
      .update(timeEntries)
      .set(body)
      .where(eq(timeEntries.id, entryId))
      .returning();
    return entry;
  }

  // DELETE /time-entries/:id
  async deleteEntry(userId: string, entryId: string) {
    await this.ownEntry(userId, entryId);
    await this.db.delete(timeEntries).where(eq(timeEntries.id, entryId));
    return { deleted: true };
  }

  // POST /timesheets/:id/submit
  async submit(userId: string, timesheetId: string) {
    const sheet = await this.ownSheet(userId, timesheetId);
    this.assertEditable(sheet);
    const full = await this.withEntries(sheet);
    if (full.entries.length === 0) throw new BadRequestException('The week has no entries');
    if (full.entries.some((e) => e.status !== 'confirmed')) {
      throw new BadRequestException('Confirm or delete every suggested entry first');
    }
    if (full.entries.some((e) => e.source !== 'leave' && !e.projectId)) {
      throw new BadRequestException('Every entry needs a project');
    }
    const [updated] = await this.db
      .update(timesheets)
      .set({ status: 'submitted', submittedAt: new Date(), managerComment: null })
      .where(eq(timesheets.id, timesheetId))
      .returning();
    await this.audit.log({
      actorId: userId,
      action: 'timesheet.submit',
      entity: 'timesheet',
      entityId: timesheetId,
      oldValue: { status: sheet.status },
      newValue: { status: 'submitted' },
    });
    return updated;
  }

  // Manager checks: the timesheet must belong to one of their direct reports
  private async reportSheet(managerId: string, timesheetId: string) {
    const [row] = await this.db
      .select({ sheet: timesheets, managerId: users.managerId })
      .from(timesheets)
      .innerJoin(users, eq(timesheets.userId, users.id))
      .where(eq(timesheets.id, timesheetId));
    if (!row) throw new NotFoundException('Timesheet not found');
    if (row.managerId !== managerId) {
      throw new ForbiddenException('You can only approve your direct reports');
    }
    if (row.sheet.status !== 'submitted') {
      throw new BadRequestException('Only submitted timesheets can be approved or returned');
    }
    return row.sheet;
  }

  // POST /timesheets/:id/approve
  async approve(managerId: string, timesheetId: string) {
    await this.reportSheet(managerId, timesheetId);
    const [updated] = await this.db
      .update(timesheets)
      .set({ status: 'approved', approvedBy: managerId })
      .where(eq(timesheets.id, timesheetId))
      .returning();
    await this.audit.log({
      actorId: managerId,
      action: 'timesheet.approve',
      entity: 'timesheet',
      entityId: timesheetId,
      oldValue: { status: 'submitted' },
      newValue: { status: 'approved' },
    });
    return updated;
  }

  // POST /timesheets/:id/return
  async returnSheet(managerId: string, timesheetId: string, comment: string) {
    await this.reportSheet(managerId, timesheetId);
    const [updated] = await this.db
      .update(timesheets)
      .set({ status: 'returned', managerComment: comment })
      .where(eq(timesheets.id, timesheetId))
      .returning();
    await this.audit.log({
      actorId: managerId,
      action: 'timesheet.return',
      entity: 'timesheet',
      entityId: timesheetId,
      oldValue: { status: 'submitted' },
      newValue: { status: 'returned', comment },
    });
    return updated;
  }

  // Used by GET /approvals: submitted weeks of my direct reports
  async pendingForManager(managerId: string) {
    return this.db
      .select({
        id: timesheets.id,
        weekStart: timesheets.weekStart,
        submittedAt: timesheets.submittedAt,
        userId: users.id,
        userName: users.name,
      })
      .from(timesheets)
      .innerJoin(users, eq(timesheets.userId, users.id))
      .where(and(eq(users.managerId, managerId), eq(timesheets.status, 'submitted')))
      .orderBy(asc(timesheets.weekStart));
  }

  // Manager view of one report's timesheet (only confirmed data, never raw activity)
  async getForManager(managerId: string, timesheetId: string) {
    const sheet = await this.reportSheet(managerId, timesheetId);
    return this.withEntries(sheet);
  }
}