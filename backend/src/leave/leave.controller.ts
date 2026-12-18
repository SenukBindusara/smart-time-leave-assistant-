import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../auth/decorators.js';
import { TimesheetsService } from '../timesheets/timesheets.service.js';
import { LeaveService } from './leave.service.js';
const idSchema = z.uuid();
const createSchema = z.object({
    leaveTypeId: z.uuid(),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    partOfDay: z.enum(['full', 'am', 'pm']).default('full'),
    originalText: z.string().max(1000).optional(),
});
const statusSchema = z.enum(['pending', 'approved', 'rejected',
    'cancelled']).default('pending');
const reasonSchema = z.object({ reason: z.string().min(1).max(1000) });
@Controller()
export class LeaveController {
    constructor(
        private readonly leave: LeaveService,
        private readonly timesheets: TimesheetsService,
    ) { }
    @Get('leave-types')
    types() {
        return this.leave.listTypes();
    }
    @Get('public-holidays')
    publicHolidays() {
        return this.leave.listPublicHolidays();
    }
    @Get('leave-balances/me')
    balances(@CurrentUser() user: AuthUser) {
        return this.leave.myBalances(user.id);
    }
    @Post('leave-requests')
    create(
        @CurrentUser() user: AuthUser,
        @Body({ schema: createSchema }) body: z.infer<typeof createSchema>,
    ) {
        return this.leave.create(user.id, body);
    }
    @Get('leave-requests/mine')
    mine(@CurrentUser() user: AuthUser) {
        return this.leave.mine(user.id);
    }
    @Post('leave-requests/:id/cancel')
    cancel(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema })
    id: string) {
        return this.leave.cancel(user.id, id);
    }
    // ----- Manager routes (used by the Approvals screen in Feature 6) -----
    @Roles('manager')
    @Get('leave-requests')
    forManager(
        @CurrentUser() user: AuthUser,
        @Query('status', { schema: statusSchema }) status: string,
    ) {
        return this.leave.forManager(user.id, status);
    }
    @Roles('manager')
    @Post('leave-requests/:id/approve')
    approve(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema })
    id: string) {
        return this.leave.approve(user.id, id);
    }
    @Roles('manager')
    @Post('leave-requests/:id/reject')
    reject(
        @CurrentUser() user: AuthUser,
        @Param('id', { schema: idSchema }) id: string,
        @Body({ schema: reasonSchema }) body: z.infer<typeof reasonSchema>,
    ) {
        return this.leave.reject(user.id, id, body.reason);
    }
    // GET /approvals : one list with both timesheets and leave
    @Roles('manager')
    @Get('approvals')
    async approvals(@CurrentUser() user: AuthUser) {
        const [sheets, leave] = await Promise.all([
            this.timesheets.pendingForManager(user.id),
            this.leave.forManager(user.id, 'pending'),
        ]);
        return { timesheets: sheets, leave };
    }
}