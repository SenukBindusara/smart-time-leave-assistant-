import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { AuditService } from '../common/audit.service.js';
import { DB, type Database } from '../db/db.module.js';
import { users } from '../db/schema.js';

@Injectable()
export class SettingsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  // PATCH /me  (TIME-71 to TIME-74)
  // Only "permitted" details: name and phone. Email, manager and roles are set by HR/IT.
  async updateProfile(userId: string, body: { name?: string; phone?: string | null }) {
    const [before] = await this.db
      .select({ name: users.name, phone: users.phone })
      .from(users)
      .where(eq(users.id, userId));
    const [after] = await this.db
      .update(users)
      .set(body)
      .where(eq(users.id, userId))
      .returning({ id: users.id, name: users.name, phone: users.phone, email: users.email });
    await this.audit.log({
      actorId: userId,
      action: 'profile.update',
      entity: 'user',
      entityId: userId,
      oldValue: before,
      newValue: body,
    });
    return after;
  }

  // POST /me/change-password  (TIME-75 to TIME-78)
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    if (!(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new BadRequestException('Your current password is wrong');
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException('The new password must be different');
    }
    await this.db
      .update(users)
      .set({ passwordHash: await hashPassword(newPassword) })
      .where(eq(users.id, userId));
    await this.audit.log({ actorId: userId, action: 'password.change', entity: 'user', entityId: userId });
    return { message: 'Password changed' };
  }
}