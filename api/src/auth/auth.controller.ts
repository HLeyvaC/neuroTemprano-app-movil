import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { CSRF_COOKIE, SESSION_COOKIE } from './auth.constants';
import { CurrentAuth } from './current-user.decorator';
import { Public, Roles } from './decorators';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { LoginDto } from './dto/login.dto';
import type { AuthContext } from './auth.types';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(dto, {
      ipAddress: request.ip,
      userAgent: request.get('user-agent'),
    });
    response.clearCookie(CSRF_COOKIE, { path: '/api' });
    this.setCookies(response, result.sessionToken, result.csrfToken, result.expiresAt);
    return { ...result.user, csrfToken: result.csrfToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @CurrentAuth() context: AuthContext,
  ) {
    await this.auth.logout(context, request.ip);
    response.clearCookie(SESSION_COOKIE, { path: '/api' });
    response.clearCookie(CSRF_COOKIE, { path: '/' });
    response.clearCookie(CSRF_COOKIE, { path: '/api' });
    return { ok: true };
  }

  @Get('me')
  me(@CurrentAuth() context: AuthContext) {
    return context.user;
  }

  @Roles('admin')
  @Post('doctors')
  createDoctor(
    @Body() dto: CreateDoctorDto,
    @CurrentAuth() context: AuthContext,
    @Req() request: Request,
  ) {
    return this.auth.createDoctor(dto, context, request.ip);
  }

  // La sesión es HttpOnly y vive en /api; CSRF usa / para que Angular pueda leerlo tras recargar.
  // Secure se activa en producción; la cookie CSRF no contiene el token de sesión.
  private setCookies(response: Response, sessionToken: string, csrfToken: string, expiresAt: Date) {
    const secure = this.config.get<string>('NODE_ENV') === 'production';
    const maxAge = Math.max(0, expiresAt.getTime() - Date.now());
    const common = { sameSite: 'strict' as const, secure, path: '/api', maxAge };
    response.cookie(SESSION_COOKIE, sessionToken, { ...common, httpOnly: true });
    response.cookie(CSRF_COOKIE, csrfToken, { ...common, path: '/', httpOnly: false });
  }
}
