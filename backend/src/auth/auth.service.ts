import { ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import { OAuth2Client } from 'google-auth-library';
import { DB, type Database } from '../db/db.module.js';
import { userRoles, users, workSchedules } from '../db/schema.js';
import { verifyPassword } from './password.js';

// One row of the users table
type UserRow = typeof users.$inferSelect;

@Injectable()
export class AuthService {
  // Google's helper that checks a Google sign-in token
  private readonly google = new OAuth2Client();

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly jwt: JwtService,
  ) {}

  // ---------- Email + password ----------
  async login(email: string, password: string) {
    const user = await this.findByEmail(email);

    // Same message for "no such user" and "wrong password", so attackers
    // cannot find out which emails exist.
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return this.startSession(user);
  }

  // ---------- Sign in with Google ----------
  // "credential" is the token Google gave the browser. We never trust it
  // blindly: verifyIdToken checks Google's signature, that it was made for
  // OUR client ID, and that it has not expired.
  async loginWithGoogle(credential: string) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new UnauthorizedException('Google sign-in is not set up on the server');
    }

    let email: string | undefined;
    try {
      const ticket = await this.google.verifyIdToken({ idToken: credential, audience: clientId });
      const payload = ticket.getPayload();
      if (payload?.email_verified) email = payload.email;
    } catch {
      // bad, fake or expired token: handled just below
    }
    if (!email) throw new UnauthorizedException('Google sign-in failed, try again');

    // Only people already in our users table may sign in (HR adds them).
    const user = await this.findByEmail(email);
    if (!user) {
      throw new ForbiddenException(`${email} is not registered here. Ask HR to add you.`);
    }
    return this.startSession(user);
  }

  // ---------- Shared ----------
  private async findByEmail(email: string): Promise<UserRow | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()));
    return user;
  }

  // Both ways of signing in end here: make OUR token for this user.
  private async startSession(user: UserRow) {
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
        phone: users.phone,
        hoursPerDay: workSchedules.hoursPerDay,
        workingDays: workSchedules.workingDays,
      })
      .from(users)
      .leftJoin(workSchedules, eq(users.workScheduleId, workSchedules.id))
      .where(eq(users.id, userId));
    return { ...row, roles: await this.getRoles(userId) };
  }
}