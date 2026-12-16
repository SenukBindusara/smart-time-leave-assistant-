// Fills the database with demo data so you and QA can log in and test.
// Run with:  npm run db:seed
import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { hashPassword } from '../auth/password.js';
import * as s from './schema.js';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema: s });

async function main() {
  // Start clean (child tables first, because of foreign keys).
  // Each new feature adds its own tables to the TOP of this list.
  await db.delete(s.timeEntries); // Feature 4
  await db.delete(s.timesheets); // Feature 4
  await db.delete(s.projects); // Feature 4
  await db.delete(s.passwordResetTokens); // Feature 2
  await db.delete(s.auditLogs);
  await db.delete(s.userRoles);
  await db.delete(s.users);
  await db.delete(s.workSchedules);
  await db.delete(s.departments);

  const [eng] = await db.insert(s.departments).values({ name: 'Engineering' }).returning();
  const [std] = await db
    .insert(s.workSchedules)
    .values({ name: 'Standard 8h Mon-Fri', hoursPerDay: 8, workingDays: [1, 2, 3, 4, 5] })
    .returning();

  const password = await hashPassword('Password123!');
  const make = async (email: string, name: string, roles: s.Role[], managerId?: string) => {
    const [u] = await db
      .insert(s.users)
      .values({ email, name, passwordHash: password, departmentId: eng.id, workScheduleId: std.id, managerId })
      .returning();
    await db.insert(s.userRoles).values(roles.map((role) => ({ userId: u.id, role })));
    return u;
  };

  // One account per role, so QA can test every screen
  const manager = await make('manager@demo.com', 'Maya Manager', ['employee', 'manager']);
  const employee = await make('employee@demo.com', 'Eric Employee', ['employee'], manager.id);
  await make('employee2@demo.com', 'Ella Employee', ['employee'], manager.id);
  const pm = await make('pm@demo.com', 'Priya PM', ['employee', 'project_manager'], manager.id);
  await make('hr@demo.com', 'Hari HR', ['employee', 'hr']);
  await make('lead@demo.com', 'Lena Leadership', ['employee', 'leadership']);
  await make('it@demo.com', 'Ivan IT', ['employee', 'it_admin']);

  // Your own Google account, so "Sign in with Google" finds you.
  // Put MY_GOOGLE_EMAIL=you@gmail.com in .env (it stays off GitHub).
  if (process.env.MY_GOOGLE_EMAIL) {
    await make(process.env.MY_GOOGLE_EMAIL.toLowerCase(), 'Me (Google)', ['employee', 'manager']);
  }

    // Feature 4: projects
  await db.insert(s.projects).values([
    { code: 'ATLAS', name: 'Atlas Web App', ownerId: pm.id },
    { code: 'BOLT', name: 'Bolt Mobile', ownerId: pm.id },
    { code: 'INT', name: 'Internal / Admin', ownerId: pm.id },
  ]);
  // FEATURE 5 adds leave types, balances and holidays here

  console.log('Seed done. Log in with any @demo.com user, password: Password123!');
  console.log('Employee used for tests:', employee.email, '| project manager:', pm.email);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => pool.end());