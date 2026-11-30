import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { CsrfGuard } from './csrf.guard';

describe('CsrfGuard', () => {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
  const contextFor = (request: Record<string, unknown>) =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  it('rejects a state-changing request without a matching token', () => {
    const request = {
      method: 'POST',
      cookies: { neurotemprano_csrf: 'cookie' },
      auth: { csrfHash: 'wrong' },
      header: () => 'header',
    };
    expect(() => new CsrfGuard(reflector).canActivate(contextFor(request))).toThrow(
      ForbiddenException,
    );
  });

  it('accepts a matching double-submit token', () => {
    const token = 'csrf-token';
    const request = {
      method: 'POST',
      cookies: { neurotemprano_csrf: token },
      auth: { csrfHash: createHash('sha256').update(token).digest('hex') },
      header: () => token,
    };
    expect(new CsrfGuard(reflector).canActivate(contextFor(request))).toBe(true);
  });
});
