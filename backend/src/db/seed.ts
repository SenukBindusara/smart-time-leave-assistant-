// Fills the database with demo data so you and QA can log in and test.
// Run with:  npm run db:seed
import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as s from './schema.js';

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
    };


    const manager = await make ('manager', 'Maya Manager', ['employee', 'manager']);
    const employee = await make ('employee', 'Eric Employee', ['employee'], manager.id);
    await make ('employee2', 'Ella Employee', ['employee'], manager.id);
    const pm = await make ('pm', 'Priya PM ', ['employee','project_manager'], manager.id);
    await make ('hr', 'Hari hr', ['employee','hr']);
    await make ('lead', 'Lena Leadership', ['employee','leadership']);
    await make ('it', 'Ivan IT ', ['employee', 'it_admin']);

    await db.insert(s.users).values({email: `former@${domain}`, name:'Fred Former', active: false });

    // FETURE 4
    // FETURE 5

    console.log('Seed Done. Sign in with Microsoft as e.g.${employee.email}');
    console.log('Project Manager for later features:', pm.email);
}

main().catch((e)=>{
    console.error(e);
    process.exit(1);
}).finally(()=>{pool.end()});