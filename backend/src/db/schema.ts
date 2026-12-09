import { 
    pgTable,
    text, 
    uuid,
    numeric,
    integer,
    boolean,
    timestamp,
    date,
    
    
} from "drizzle-orm/pg-core";

// Organisation 

export const departments = pgTable('departments', {
    id : uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
});

export const workShedules = pgTable('work_schedules',{
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    hoursPerDay: numeric ('hours_per_day', {precision:4, scale:2, mode:'number'}).notNull().default(8),

    // Working days as numbers : 1 = Monday ..... 7 = Sunday
    workingDays: integer('working_days').array().notNull().default([1,2,3,4,5])

});

export const users = pgTable('users',{
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull().unique(),
    name:text('name').notNull(),

    //The User's Microsoft account id ("oid"). Filled in on their frist sign-in.
    microsoftId: text('microsoft_id').unique(),

    //HR can switch a user off without deleting their history.
    active: boolean('active').notNull().default(true),
    departmentId: uuid('department_id').references(()=> workShedules.id),

    // A user's manager is another user (self reference)
    managerId: uuid('manager_id'),
    workScheduleId: uuid('work_schedule_id').references(()=> workShedules.id),
    employmentType: text('employment_type').notNull().default('full_time'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
});


export const ROLES  = [
    'employee',
    'manager',
    'project_manager',
    'hr',
    'leadership',
    'it_admin',
] as const;

export type Roles = (typeof ROLES)[number];