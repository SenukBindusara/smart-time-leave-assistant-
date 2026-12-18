import { Module } from '@nestjs/common';
import { TimesheetsModule } from '../timesheets/timesheets.module.js';
import { LeaveController } from './leave.controller.js';
import { LeaveService } from './leave.service.js';
@Module({
    imports: [TimesheetsModule],
    controllers: [LeaveController],
    providers: [LeaveService],
})
export class LeaveModule { }