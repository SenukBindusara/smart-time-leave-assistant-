import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../auth/decorators.js';
import { TimesheetsService } from './timesheets.service.js';

const isoDate = z.iso.date(); // "2026-12-07"
const idSchema = z.uuid();

const addEntrySchema = z.object({
  projectId: z.uuid(),
  workDate: isoDate,
  hours: z.number().gt(0).max(24),
  note: z.string().max(500).optional(),
});

// .refine(...) turns an empty update {} into a clear 400 error instead of a crash
const updateEntrySchema = z
  .object({
    projectId: z.uuid().optional(),
    hours: z.number().gt(0).max(24).optional(),
    note: z.string().max(500).optional(),
    status: z.literal('confirmed').optional(),
  })
  .refine((b) => Object.keys(b).length > 0, 'Send at least one field to update');

const returnSchema = z.object({ comment: z.string().min(1).max(1000) });

@Controller()
export class TimesheetsController {
  constructor(private readonly service: TimesheetsService) {}

  @Get('timesheets')
  getWeek(@CurrentUser() user: AuthUser, @Query('week', { schema: isoDate }) week: string) {
    return this.service.getWeek(user.id, week);
  }

  @Post('timesheets/:id/entries')
  addEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: addEntrySchema }) body: z.infer<typeof addEntrySchema>,
  ) {
    return this.service.addEntry(user.id, id, body);
  }

  @Patch('time-entries/:id')
  updateEntry(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: updateEntrySchema }) body: z.infer<typeof updateEntrySchema>,
  ) {
    return this.service.updateEntry(user.id, id, body);
  }

  @Delete('time-entries/:id')
  deleteEntry(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: string) {
    return this.service.deleteEntry(user.id, id);
  }

  @Post('timesheets/:id/submit')
  submit(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: string) {
    return this.service.submit(user.id, id);
  }

  // ----- Manager routes (used by the Approvals screen in Feature 6) -----

  @Roles('manager')
  @Get('timesheets/:id/review')
  review(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: string) {
    return this.service.getForManager(user.id, id);
  }

  @Roles('manager')
  @Post('timesheets/:id/approve')
  approve(@CurrentUser() user: AuthUser, @Param('id', { schema: idSchema }) id: string) {
    return this.service.approve(user.id, id);
  }

  @Roles('manager')
  @Post('timesheets/:id/return')
  returnSheet(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: returnSchema }) body: z.infer<typeof returnSchema>,
  ) {
    return this.service.returnSheet(user.id, id, body.comment);
  }
}