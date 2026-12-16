import {
  pgTable,
  uuid,
  text,
  integer,
  numeric,
  date,
  timestamp,
  boolean,
  jsonb,
  primaryKey,
  unique,
} from 'drizzle-orm/pg-core';

// ---------- Organisation ----------

export const departments = pgTable('departments', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
});

export const workSchedules = pgTable('work_schedules', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  hoursPerDay: numeric('hours_per_day', { precision: 4, scale: 2, mode: 'number' })
    .notNull()
    .default(8),
  // Working days as numbers: 1 = Monday ... 7 = Sunday
  workingDays: integer('working_days').array().notNull().default([1, 2, 3, 4, 5]),
});

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  departmentId: uuid('department_id').references(() => departments.id),
  // A user's line manager is another user (self reference)
  managerId: uuid('manager_id'),
  workScheduleId: uuid('work_schedule_id').references(() => workSchedules.id),
  employmentType: text('employment_type').notNull().default('full-time'),
  phone: text('phone'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const ROLES = [
  'employee',
  'manager',
  'project_manager',
  'hr',
  'leadership',
  'it_admin',
] as const;
export type Role = (typeof ROLES)[number];

export const userRoles = pgTable(
  'user_roles',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').$type<Role>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);


// One row per "forgot password" email. We store only a hash of the token.
export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
});

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  ownerId: uuid('owner_id').references(() => users.id),
  active: boolean('active').notNull().default(true),
});

// ---------- Time ----------

export const timesheets = pgTable(
  'timesheets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    weekStart: date('week_start', { mode: 'string' }).notNull(), // always a Monday
    // draft -> submitted -> approved | returned
    status: text('status').notNull().default('draft'),
    approvedBy: uuid('approved_by').references(() => users.id),
    managerComment: text('manager_comment'),
    submittedAt: timestamp('submitted_at'),
  },
  (t) => [unique().on(t.userId, t.weekStart)], // one timesheet per user per week
);

export const timeEntries = pgTable('time_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  timesheetId: uuid('timesheet_id')
    .notNull()
    .references(() => timesheets.id, { onDelete: 'cascade' }),
  projectId: uuid('project_id').references(() => projects.id), // null for leave
  workDate: date('work_date', { mode: 'string' }).notNull(),
  hours: numeric('hours', { precision: 4, scale: 2, mode: 'number' }).notNull(),
  // calendar | github | manual | leave
  source: text('source').notNull().default('manual'),
  // suggested -> confirmed
  status: text('status').notNull().default('confirmed'),
  // high | medium | low (only for suggestions)
  confidence: text('confidence'),
  note: text('note'),
  leaveRequestId: uuid('leave_request_id'),
});

// ---------- History ----------

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  actorId: uuid('actor_id').references(() => users.id),
  action: text('action').notNull(), // e.g. "leave.approve"
  entity: text('entity').notNull(), // e.g. "leave_request"
  entityId: uuid('entity_id'),
  oldValue: jsonb('old_value'),
  newValue: jsonb('new_value'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});