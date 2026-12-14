import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '../db/schema.js';

// What we keep about the signed-in user on every request
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  roles: Role[];
}

// @Public() marks a route that does not need a login (e.g. /auth/login)
export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

// @Roles('manager') limits a route to users who hold one of these roles
export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

// @CurrentUser() user: AuthUser  gives you the signed-in user in a controller
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);