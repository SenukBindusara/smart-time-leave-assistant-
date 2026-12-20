import 'dotenv/config';
import { createHash } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set before seeding demo leave data.');
const pool = new Pool({ connectionString: databaseUrl });
const db = drizzle(pool, { schema });
const SAMPLE_KEY = 'leave-showcase-v1';

function stableId(email: string, key: string) {
  const hex = createHash('sha256').update(`${SAMPLE_KEY}:${email}:${key}`).digest('hex').slice(0, 32).split('');
  hex[12] = '5';
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const value = hex.join('');
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

function addDays(date: string, amount: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

function moveToWeekday(date: string, direction: -1 | 1) {
  let value = date;
  for (let attempts = 0; attempts < 7; attempts += 1) {
    const weekday = new Date(`${value}T00:00:00Z`).getUTCDay();
    if (weekday !== 0 && weekday !== 6) return value;
    value = addDays(value, direction);
  }
  throw new Error('Could not find a weekday for the demo leave date.');
}

async function main() {
  const args = process.argv.slice(2);
  const cleanup = args.includes('--cleanup');
  const email = (args.find((arg) => !arg.startsWith('-')) ?? process.env.DEMO_LEAVE_EMAIL)?.trim().toLowerCase();
  if (!email) {
    throw new Error('Pass the employee email, for example: npm run db:seed:leave-demo -- employee@demo.com');
  }

  const [user] = await db
    .select({ id: schema.users.id, managerId: schema.users.managerId })
    .from(schema.users)
    .where(eq(schema.users.email, email));
  if (!user) throw new Error(`No employee account found for ${email}.`);

  const sampleIds = ['pending', 'approved-annual', 'approved-sick', 'rejected']
    .map((key) => stableId(email, key));
  if (cleanup) {
    await db.delete(schema.leaveRequests).where(
      and(eq(schema.leaveRequests.userId, user.id), inArray(schema.leaveRequests.id, sampleIds)),
    );
    console.log(`Removed demo leave requests for ${email}.`);
    return;
  }

  const types = await db
    .select({
      id: schema.leaveTypes.id,
      code: schema.leaveTypes.code,
    })
    .from(schema.leaveTypes)
    .where(inArray(schema.leaveTypes.code, ['annual', 'sick']));
  const annual = types.find((type) => type.code === 'annual');
  const sick = types.find((type) => type.code === 'sick');
  if (!annual || !sick) {
    throw new Error('Annual and sick leave types are required. Initialize leave data before running this demo seeder.');
  }

  const year = new Date().getFullYear();
  const balances = await db
    .select({ leaveTypeId: schema.leaveBalances.leaveTypeId })
    .from(schema.leaveBalances)
    .where(and(
      eq(schema.leaveBalances.userId, user.id),
      eq(schema.leaveBalances.year, year),
      inArray(schema.leaveBalances.leaveTypeId, [annual.id, sick.id]),
    ));
  if (balances.length < 2) {
    throw new Error(`Current-year annual and sick balances are required for ${email}. Initialize leave balances first.`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const pendingDate = moveToWeekday(addDays(today, 3), 1);
  const approvedDate = moveToWeekday(addDays(today, -7), -1);
  const sickDate = moveToWeekday(addDays(today, -18), -1);
  const rejectedDate = moveToWeekday(addDays(today, -35), -1);
  const rejectedEndDate = moveToWeekday(addDays(rejectedDate, 1), 1);
  const samples = [
    {
      id: sampleIds[0],
      userId: user.id,
      leaveTypeId: annual.id,
      startDate: pendingDate,
      endDate: pendingDate,
      partOfDay: 'am',
      days: 0.5,
      status: 'pending',
      originalText: 'Annual leave: half day in the morning',
      approverId: user.managerId,
    },
    {
      id: sampleIds[1],
      userId: user.id,
      leaveTypeId: annual.id,
      startDate: approvedDate,
      endDate: approvedDate,
      partOfDay: 'full',
      days: 1,
      status: 'approved',
      originalText: 'Annual leave for a personal appointment',
      approverId: user.managerId,
    },
    {
      id: sampleIds[2],
      userId: user.id,
      leaveTypeId: sick.id,
      startDate: sickDate,
      endDate: sickDate,
      partOfDay: 'full',
      days: 1,
      status: 'approved',
      originalText: 'Sick leave',
      approverId: user.managerId,
    },
    {
      id: sampleIds[3],
      userId: user.id,
      leaveTypeId: annual.id,
      startDate: rejectedDate,
      endDate: rejectedEndDate,
      partOfDay: 'full',
      days: 2,
      status: 'rejected',
      originalText: 'Annual leave for two days',
      approverId: user.managerId,
      decisionReason: 'Please coordinate with the team before booking these dates.',
    },
  ];

  await db
    .insert(schema.leaveRequests)
    .values(samples)
    .onConflictDoNothing({ target: schema.leaveRequests.id });
  console.log(`Added demo leave requests for ${email}. Re-running is safe; use --cleanup to remove them.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
