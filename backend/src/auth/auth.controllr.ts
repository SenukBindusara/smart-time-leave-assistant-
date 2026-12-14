import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { AuthService } from './auth.service.js';
import { type AuthUser, CurrentUser, Public } from './decorators.js';

// The shape the request body must have. Anything else gets a 400 error.
const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});
type LoginBody = z.infer<typeof loginSchema>;

const googleSchema = z.object({
  credential: z.string().min(1), // the token from the Google button
});
type GoogleBody = z.infer<typeof googleSchema>;

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('auth/login')
  @HttpCode(200)
  login(@Body({ schema: loginSchema }) body: LoginBody) {
    return this.auth.login(body.email, body.password);
  }

  @Public()
  @Post('auth/google')
  @HttpCode(200)
  google(@Body({ schema: googleSchema }) body: GoogleBody) {
    return this.auth.loginWithGoogle(body.credential);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }
}