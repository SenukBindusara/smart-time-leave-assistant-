import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

async function main() {
  await db
    .insert(schema.leaveTypes)
    .values([
      { code: 'annual', name: 'Annual leave', yearlyAllowance: 14 },
      { code: 'sick', name: 'Sick leave', yearlyAllowance: 7, allowNegative: true },
      { code: 'unpaid', name: 'Unpaid leave', yearlyAllowance: 0, tracksBalance: false },
    ])
    .onConflictDoNothing({ target: schema.leaveTypes.code });

  const [existingHoliday] = await db
    .select({ id: schema.publicHolidays.id })
    .from(schema.publicHolidays)
    .limit(1);
  if (!existingHoliday) {
    await db.insert(schema.publicHolidays).values([
      { date: '2026-12-25', name: 'Christmas Day' },
      { date: '2027-01-14', name: 'Demo holiday' },
    ]);
  }

  const users = await db.select({ id: schema.users.id }).from(schema.users);
  const trackedTypes = await db
    .select({
      id: schema.leaveTypes.id,
      yearlyAllowance: schema.leaveTypes.yearlyAllowance,
    })
    .from(schema.leaveTypes)
    .where(eq(schema.leaveTypes.tracksBalance, true));
  const currentYear = new Date().getFullYear();
  const balances = users.flatMap((user) =>
    trackedTypes.flatMap((type) =>
      [currentYear, currentYear + 1].map((year) => ({
        userId: user.id,
        leaveTypeId: type.id,
        year,
        daysLeft: type.yearlyAllowance,
      })),
    ),
  );
  if (balances.length > 0) {
    await db
      .insert(schema.leaveBalances)
      .values(balances)
      .onConflictDoNothing({
        target: [
          schema.leaveBalances.userId,
          schema.leaveBalances.leaveTypeId,
          schema.leaveBalances.year,
        ],
      });
  }

  console.log('Leave defaults initialized without replacing existing balances or holidays.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
