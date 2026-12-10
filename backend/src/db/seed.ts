import * as s from './schema.js';
import {Pool} from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

const pool = new Pool({connectionString: process.env.DATABASE_URL});
const db = drizzle(pool, {schema : s});

// The demo user must also exist in your Microsoft Enter test tenant with the same
// email eg: employee.@yourcompany.com.onmicrosoft.com . set DEMO_EMAIL_DOMAIN in .env

const domain = process.env.DEMO_EMAIL_DOMAIN ?? 'demo.com';

async function main(){
    // Start Clean 
    await db.delete (s.auditLogs);
    await db.delete(s.userRoles);
    await db.delete(s.users);
    await db.delete(s.workShedules);
    await db.delete(s.departments);

    const [eng] = await db.insert(s.departments).values({name:'Engineering'}).returning();
    const [std] = await db.insert(s.workShedules).values({name:'Standard 8h Mon-Fri', hoursPerDay:8, workingDays:[1,2,3,4,5]}).returning();

    // No Password here : Microsoft checks passwords, not our app.
    const make = async (user: string, name : string, roles : s.Roles[], managerId?: string)=> {
        const [u] = await db.insert(s.users).values({
            email: `${user}@${domain}`,
            name,
            departmentId: eng.id,
            workScheduleId: std.id,
            managerId,

        }).returning();

        await db.insert(s.userRoles).values(roles.map((role) => ({userId: u.id, role})));
        return u;
    }
}
