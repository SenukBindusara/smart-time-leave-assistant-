import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { AuditService } from '../common/audit.service.js';
import { MailService } from '../common/mail.service.js';
import { DB, type Database } from '../db/db.module.js';
import { passwordResetTokens, users } from '../db/schema.js';
import { hashPassword } from './password.js';

const VALID_MINUTES = 30;

// We email the raw token but store only its SHA-256 hash.
// If someone steals the database, the stored hashes cannot be used as links.
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class PasswordResetService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  // POST /auth/forgot-password  (TIME-9 to TIME-16)
  async requestReset(email: string) {
    const [user] = await this.db.select().from(users).where(eq(users.email, email.toLowerCase()));

    // Always answer the same way, so nobody can test which emails exist.
    const answer = { message: 'If that email is registered, a reset link has been sent.' };
    if (!user) return answer;

    const token = randomBytes(32).toString('hex');
    await this.db.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + VALID_MINUTES * 60 * 1000),
    });

    const link = `${process.env.FRONTEND_URL ?? 'http://localhost:5173'}/reset-password?token=${token}`;
    await this.mail.send(
      user.email,
      'Reset your password',
      `Hi ${user.name},\n\nOpen this link to choose a new password. It works once and expires in ${VALID_MINUTES} minutes:\n${link}\n\nIf you did not ask for this, ignore this email.`,
    );
    return answer;
  }

  // POST /auth/reset-password  (TIME-17 to TIME-20)
  async resetPassword(token: string, newPassword: string) {
    const [row] = await this.db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, sha256(token)),
          isNull(passwordResetTokens.usedAt), // not used yet
          gt(passwordResetTokens.expiresAt, new Date()), // not expired
        ),
      );
    if (!row) throw new BadRequestException('This reset link is invalid or has expired');

    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: await hashPassword(newPassword) })
        .where(eq(users.id, row.userId));
      await tx
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, row.id));
    });
    await this.audit.log({ actorId: row.userId, action: 'password.reset', entity: 'user', entityId: row.userId });
    return { message: 'Password changed. You can now sign in.' };
  }
}