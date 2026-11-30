import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {
  it('rejects an API request without a session cookie', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const auth = { authenticate: jest.fn().mockRejectedValue(new Error('session required')) };
    const request = { cookies: {} };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    await expect(new AuthGuard(reflector, auth as never).canActivate(context)).rejects.toThrow(
      'session required',
    );
    expect(auth.authenticate).toHaveBeenCalledWith(undefined);
  });
});
