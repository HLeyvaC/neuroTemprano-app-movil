import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash, timingSafeEqual } from 'node:crypto';
import { CSRF_COOKIE } from './auth.constants';
import { IS_PUBLIC_KEY } from './decorators';
import type { AuthenticatedRequest } from './auth-request';

/** En mutaciones privadas compara cabecera y cookie, y vincula su hash con la sesión autenticada. */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
    const header = request.header('x-csrf-token');
    const cookie = request.cookies?.[CSRF_COOKIE];
    if (!header || !cookie || header !== cookie || !request.auth)
      throw new ForbiddenException('Token CSRF requerido.');
    const actual = Buffer.from(createHash('sha256').update(header).digest('hex'));
    const expected = Buffer.from(request.auth.csrfHash);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      throw new ForbiddenException('Token CSRF inválido.');
    return true;
  }
}
