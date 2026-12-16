import { Body, Controller, HttpCode, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { type AuthUser, CurrentUser } from '../auth/decorators.js';
import { newPasswordSchema } from '../auth/password-rules.js';
import { SettingsService } from './settings.service.js';

const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    // digits, spaces, + and - only, e.g. "+94 77 123 4567"; null clears it
    phone: z
      .string()
      .regex(
        /^[+0-9 -]{7,20}$/,
        'Phone may contain digits, spaces, + and - only',
      )
      .nullable()
      .optional(),
  })
  .refine(
    (b) => Object.keys(b).length > 0,
    'Send at least one field to update',
  );

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: newPasswordSchema,
});

@Controller('me')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Patch()
  update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: profileSchema }) body: z.infer<typeof profileSchema>,
  ) {
    return this.settings.updateProfile(user.id, body);
  }

  @Post('change-password')
  @HttpCode(200)
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changePasswordSchema })
    body: z.infer<typeof changePasswordSchema>,
  ) {
    return this.settings.changePassword(
      user.id,
      body.currentPassword,
      body.newPassword,
    );
  }
}