import {
    BadRequestException,
    ForbiddenException,
    Inject,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { AuditService } from '../common/audit.service.js';
import { datesBetween, dayOfWeek, mondayOf } from '../common/dates.js';
import { DB, type Database } from '../db/db.module.js';
import {
    leaveBalances,
    leaveRequests,
    leaveTypes,
    publicHolidays,
    timeEntries,
    timesheets,
    users,
    workSchedules,
} from '../db/schema.js';
export interface NewLeave {
    leaveTypeId: string;
    startDate: string;
    endDate: string;
    partOfDay: 'full' | 'am' | 'pm';
    originalText?: string;
}
@Injectable()
export class LeaveService {
    constructor(
        @Inject(DB) private readonly db: Database,
        private readonly audit: AuditService,
    ) { }
    listTypes() {
        return this.db.select().from(leaveTypes).orderBy(asc(leaveTypes.name));
    }
    listPublicHolidays() {
        return this.db
            .select({ date: publicHolidays.date, name: publicHolidays.name })
            .from(publicHolidays)
            .orderBy(asc(publicHolidays.date));
    }
    // GET /leave-balances/me
    myBalances(userId: string) {
        return this.db
            .select({
                leaveTypeId: leaveTypes.id,
                code: leaveTypes.code,
                name: leaveTypes.name,
                year: leaveBalances.year,
                daysLeft: leaveBalances.daysLeft,
            })
            .from(leaveBalances)
            .innerJoin(leaveTypes, eq(leaveBalances.leaveTypeId, leaveTypes.id))
            .where(eq(leaveBalances.userId, userId))
            .orderBy(asc(leaveTypes.name), asc(leaveBalances.year));
    }
    // The user's working schedule (default 8h, Mon-Fri)
    private async scheduleOf(userId: string) {
        const [row] = await this.db
            .select({
                hoursPerDay: workSchedules.hoursPerDay, workingDays:
                    workSchedules.workingDays
            })
            .from(users)
            .leftJoin(workSchedules, eq(users.workScheduleId, workSchedules.id))
            .where(eq(users.id, userId));
        return {
            hoursPerDay: row?.hoursPerDay ?? 8,
            workingDays: row?.workingDays ?? [1, 2, 3, 4, 5],
        };
    }
    // Dates in the range that are working days and not public holidays
    async workingDates(userId: string, start: string, end: string) {
        const { workingDays } = await this.scheduleOf(userId);
        const holidays = await this.db
            .select({ date: publicHolidays.date })
            .from(publicHolidays)
            .where(and(gte(publicHolidays.date, start), lte(publicHolidays.date,
                end)));
        const holidaySet = new Set(holidays.map((h) => h.date));
        return datesBetween(start, end).filter(
            (d) => workingDays.includes(dayOfWeek(d)) && !holidaySet.has(d),
        );
    }
    // POST /leave-requests
    async create(userId: string, input: NewLeave) {
        if (input.endDate < input.startDate) {
            throw new BadRequestException('End date is before start date');
        }
        if (input.partOfDay !== 'full' && input.startDate !== input.endDate) {
            throw new BadRequestException('A half day must start and end on the same date');
        }
        if (input.startDate.slice(0, 4) !== input.endDate.slice(0, 4)) {
            throw new BadRequestException('Split leave that crosses into a new year into two requests');
        }
        const dates = await this.workingDates(userId, input.startDate,
            input.endDate);
        if (dates.length === 0) {
            throw new BadRequestException('There are no working days in this range');
        }
        const days = input.partOfDay === 'full' ? dates.length : 0.5;
        // Clash with my own pending or approved leave?
        const clashes = await this.db
            .select({ id: leaveRequests.id })
            .from(leaveRequests)
            .where(
                and(
                    eq(leaveRequests.userId, userId),
                    inArray(leaveRequests.status, ['pending', 'approved']),
                    lte(leaveRequests.startDate, input.endDate),
                    gte(leaveRequests.endDate, input.startDate),
                ),
            );
        if (clashes.length > 0) {
            throw new BadRequestException('You already have leave booked on some of these days');
        }
        // Balance check, following the leave type's policy
        const warnings: string[] = [];
        const [type] = await
            this.db.select().from(leaveTypes).where(eq(leaveTypes.id,
                input.leaveTypeId));
        if (!type) throw new BadRequestException('Unknown leave type');
        if (type.tracksBalance) {
            const left = await this.daysLeft(userId, type.id,
                Number(input.startDate.slice(0, 4)));
            if (days > left) {
                if (!type.allowNegative) {
                    throw new BadRequestException(
                        `Not enough ${type.name} balance: you asked for ${days} day(s),${left} left`,
                    );
                }
                warnings.push(`This takes your ${type.name} balance below zero(${left} left)`);
            }
        }
        const [me] = await this.db.select().from(users).where(eq(users.id,
            userId));
        const [request] = await this.db
            .insert(leaveRequests)
            .values({
                ...input, userId, days, approverId: me.managerId, status:
                    'pending'
            })
            .returning();
        await this.audit.log({
            actorId: userId,
            action: 'leave.request',
            entity: 'leave_request',
            entityId: request.id,
            newValue: request,
        });
        return { request, warnings };
    }
    private async daysLeft(userId: string, leaveTypeId: string, year: number) {
        const [bal] = await this.db
            .select()
            .from(leaveBalances)
            .where(
                and(
                    eq(leaveBalances.userId, userId),
                    eq(leaveBalances.leaveTypeId, leaveTypeId),
                    eq(leaveBalances.year, year),
                ),
            );
        return bal?.daysLeft ?? 0;
    }
    // GET /leave-requests/mine
    mine(userId: string) {
        return this.db
            .select({
                id: leaveRequests.id,
                startDate: leaveRequests.startDate,
                endDate: leaveRequests.endDate,
                partOfDay: leaveRequests.partOfDay,
                days: leaveRequests.days,
                status: leaveRequests.status,
                decisionReason: leaveRequests.decisionReason,
                typeName: leaveTypes.name,
            })
            .from(leaveRequests)
            .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
            .where(eq(leaveRequests.userId, userId))
            .orderBy(desc(leaveRequests.startDate));
    }
    // GET /leave-requests?status=pending (manager: only direct reports)
    forManager(managerId: string, status: string) {
        return this.db
            .select({
                id: leaveRequests.id,
                startDate: leaveRequests.startDate,
                endDate: leaveRequests.endDate,
                partOfDay: leaveRequests.partOfDay,
                days: leaveRequests.days,
                status: leaveRequests.status,
                originalText: leaveRequests.originalText,
                typeName: leaveTypes.name,
                userId: users.id,
                userName: users.name,
            })
            .from(leaveRequests)
            .innerJoin(users, eq(leaveRequests.userId, users.id))
            .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
            .where(and(eq(users.managerId, managerId), eq(leaveRequests.status,
                status)))
            .orderBy(asc(leaveRequests.startDate));
    }
    private async load(id: string) {
        const [req] = await
            this.db.select().from(leaveRequests).where(eq(leaveRequests.id, id));
        if (!req) throw new NotFoundException('Leave request not found');
        return req;
    }
    private async assertManagerOf(managerId: string, req: typeof
        leaveRequests.$inferSelect) {
        const [owner] = await this.db.select().from(users).where(eq(users.id,
            req.userId));
        if (owner.managerId !== managerId) {
            throw new ForbiddenException('You can only decide on your direct reports');
        }
        if (req.status !== 'pending') {
            throw new BadRequestException(`This request is already ${req.status}`);
        }
    }
    // POST /leave-requests/:id/approve
    // Everything happens in ONE transaction: if any step fails, nothing is saved.
    async approve(managerId: string, id: string) {
        const req = await this.load(id);
        await this.assertManagerOf(managerId, req);
        const dates = await this.workingDates(req.userId, req.startDate,
            req.endDate);
        const { hoursPerDay } = await this.scheduleOf(req.userId);
        const hours = req.partOfDay === 'full' ? hoursPerDay : hoursPerDay / 2;
        const [type] = await
            this.db.select().from(leaveTypes).where(eq(leaveTypes.id, req.leaveTypeId));
        await this.db.transaction(async (tx) => {
            await tx
                .update(leaveRequests)
                .set({ status: 'approved' })
                .where(eq(leaveRequests.id, id));
            if (type.tracksBalance) {
                await this.changeBalance(tx, req, -req.days);
            }
            // Put locked "leave" entries into the timesheet of each week
            for (const date of dates) {
                const weekStart = mondayOf(date);
                await tx
                    .insert(timesheets)
                    .values({ userId: req.userId, weekStart })
                    .onConflictDoNothing();
                const [sheet] = await tx
                    .select()
                    .from(timesheets)
                    .where(and(eq(timesheets.userId, req.userId),
                        eq(timesheets.weekStart, weekStart)));
                await tx.insert(timeEntries).values({
                    timesheetId: sheet.id,
                    workDate: date,
                    hours,
                    source: 'leave',
                    status: 'confirmed',
                    note: type.name,
                    leaveRequestId: id,
                });
            }
        });
        await this.audit.log({
            actorId: managerId,
            action: 'leave.approve',
            entity: 'leave_request',
            entityId: id,
            oldValue: { status: 'pending' },
            newValue: { status: 'approved' },
        });
        // Sprint 2: also block the time in the employee's calendar here.
        return this.load(id);
    }
    // Adds (or with a minus number, removes) days from a balance
    private async changeBalance(
        tx: Parameters<Parameters<Database['transaction']>[0]>[0],
        req: typeof leaveRequests.$inferSelect,
        delta: number,
    ) {
        const year = Number(req.startDate.slice(0, 4));
        await tx
            .insert(leaveBalances)
            .values({
                userId: req.userId, leaveTypeId: req.leaveTypeId, year,
                daysLeft: delta
            })
            .onConflictDoUpdate({
                target: [leaveBalances.userId, leaveBalances.leaveTypeId,
                leaveBalances.year],
                set: { daysLeft: sql`${leaveBalances.daysLeft} + ${delta}` },
            });
    }
    // POST /leave-requests/:id/reject
    async reject(managerId: string, id: string, reason: string) {
        const req = await this.load(id);
        await this.assertManagerOf(managerId, req);
        await this.db
            .update(leaveRequests)
            .set({ status: 'rejected', decisionReason: reason })
            .where(eq(leaveRequests.id, id));
        await this.audit.log({
            actorId: managerId,
            action: 'leave.reject',
            entity: 'leave_request',
            entityId: id,
            oldValue: { status: 'pending' },
            newValue: { status: 'rejected', reason },
        });
        return this.load(id);
    }
    // POST /leave-requests/:id/cancel (the approve steps, in reverse)
    async cancel(userId: string, id: string) {
        const req = await this.load(id);
        if (req.userId !== userId) throw new ForbiddenException('Not your request');
        if (!['pending', 'approved'].includes(req.status)) {
            throw new BadRequestException(`This request is already ${req.status}`);
        }
        const [type] = await
            this.db.select().from(leaveTypes).where(eq(leaveTypes.id, req.leaveTypeId));
        await this.db.transaction(async (tx) => {
            await tx.update(leaveRequests).set({
                status: 'cancelled'
            }).where(eq(leaveRequests.id, id));
            if (req.status === 'approved') {
                await tx.delete(timeEntries).where(eq(timeEntries.leaveRequestId,
                    id));
                if (type.tracksBalance) await this.changeBalance(tx, req, +req.days);
            }
        });
        await this.audit.log({
            actorId: userId,
            action: 'leave.cancel',
            entity: 'leave_request',
            entityId: id,
            oldValue: { status: req.status },
            newValue: { status: 'cancelled' },
        });
        return this.load(id);
    }
}