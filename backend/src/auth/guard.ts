import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '../db/schema.js';
import { AuthUser, IS_PUBLIC, ROLES_KEY } from './decorators.js';

// Runs before EVERY route. Checks the "Authorization: Bearer <token>" header.
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Please sign in');

    try {
      const payload = await this.jwt.verifyAsync(token);
      const user: AuthUser = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        roles: payload.roles,
      };
      req.user = user; // now @CurrentUser() can read it
      return true;
    } catch {
      throw new UnauthorizedException('Your session has expired, sign in again');
    }
  }
}

// Runs after JwtAuthGuard. Checks @Roles(...) on the route, if there is one.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const needed = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!needed || needed.length === 0) return true;

    const user: AuthUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user) return true; // public route
    if (needed.some((r) => user.roles.includes(r))) return true;
    throw new ForbiddenException('You do not have the role needed for this');
  }
}