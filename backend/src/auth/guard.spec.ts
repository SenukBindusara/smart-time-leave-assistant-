import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { type Database } from '../db/db.module.js';
import { JwtAuthGuard } from './guard.js';

describe('JwtAuthGuard', () => {
  it('rejects a valid token whose user was removed from the database', async () => {
    const where = vi.fn().mockResolvedValue([]);
    const from = vi.fn().mockReturnValue({ where });
    const select = vi.fn().mockReturnValue({ from });
    const db = { select } as unknown as Database;
    const jwt = {
      verifyAsync: vi.fn().mockResolvedValue({
        sub: 'removed-user',
        email: 'employee@example.com',
        name: 'Employee',
        roles: ['employee'],
      }),
    } as unknown as JwtService;
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const request = { headers: { authorization: 'Bearer valid-token' } };
    const context = {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: vi.fn().mockReturnValue({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    const guard = new JwtAuthGuard(jwt, reflector, db);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(select).toHaveBeenCalledOnce();
  });
});
