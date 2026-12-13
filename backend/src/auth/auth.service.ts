import { ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import { AuditService } from '../common/audit.service.js';
import { DB, type DataBase } from '../db/db.module.js';
import { userRoles, users, workShedules } from '../db/schema.js';
import { verifyMicrosoftToken } from './micorsoft.js';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: DataBase,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  // POST /auth/microsoft  (TIME-1 to TIME-8)
  // The browser signed in with Microsoft and sends us Microsoft's ID token.
  async loginWithMicrosoft(idToken: string) {
    // 1. Is the token really from our company's Microsoft tenant, for this app?
    let ms;
    try {
      ms = await verifyMicrosoftToken(idToken);
    } catch {
      throw new UnauthorizedException('Microsoft sign-in could not be verified. Please try again.');
    }

    // 2. Find the person: first by Microsoft id, then by email (their first sign-in)
    let [user] = await this.db.select().from(users).where(eq(users.microsoftId, ms.oid));
    if (!user) {
      [user] = await this.db.select().from(users).where(eq(users.email, ms.email));
      if (user) {
        // First sign-in of someone HR already added: remember their Microsoft id
        [user] = await this.db
          .update(users)
          .set({ microsoftId: ms.oid })
          .where(eq(users.id, user.id))
          .returning();
      }
    }

    // 3. Someone in the company who is not in our system yet: add them as an employee.
    //    HR sets their manager and extra roles later.
    if (!user) {
      [user] = await this.db
        .insert(users)
        .values({ email: ms.email, name: ms.name, microsoftId: ms.oid })
        .returning();
      await this.db.insert(userRoles).values({ userId: user.id, role: 'employee' });
      await this.audit.log({ actorId: user.id, action: 'user.first_login', entity: 'user', entityId: user.id });
    }

    // 4. HR can switch an account off 
    if (!user.active) {
      throw new ForbiddenException('Your account is switched off in this system. Please contact HR.');
    }

    // 5. Give the browser OUR token, with our roles, used for every later request
    const roles = await this.getRoles(user.id);
    const token = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      roles,
    });
    return { token, user: { id: user.id, email: user.email, name: user.name, roles } };
  }

  async getRoles(userId: string) {
    const rows = await this.db.select().from(userRoles).where(eq(userRoles.userId, userId));
    return rows.map((r) => r.role);
  }

  // GET /me : current user, roles and work schedule
  async me(userId: string) {
    const [row] = await this.db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        managerId: users.managerId,
        employmentType: users.employmentType,
        hoursPerDay: workShedules.hoursPerDay,
        workingDays: workShedules.workingDays,
      })
      .from(users)
      .leftJoin(workShedules, eq(users.workScheduleId, workShedules.id))
      .where(eq(users.id, userId));
    return { ...row, roles: await this.getRoles(userId) };
  }
}