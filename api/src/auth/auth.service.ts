import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { SESSION_TTL_MS } from './auth.constants';
import { AuditService } from './audit.service';
import type { AuthContext, AuthRole, AuthUser } from './auth.types';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { LoginDto } from './dto/login.dto';
import { Doctor } from './entities/doctor.entity';
import { AuthSession } from './entities/session.entity';

// También se compara un hash cuando no existe la cuenta para evitar una salida inmediata.
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5x8eJ5Jf1s5vJ7Qj2H8lZfD5hQ8Jg2K';

export interface LoginResult {
  user: AuthUser;
  sessionToken: string;
  csrfToken: string;
  expiresAt: Date;
}

/** Gestiona sesiones opacas: la base almacena hashes y el cliente recibe los tokens originales. */
@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
    private readonly audit: AuditService,
  ) {}

  async login(
    dto: LoginDto,
    metadata: { ipAddress?: string | null; userAgent?: string | null },
  ): Promise<LoginResult> {
    const email = dto.email.trim().toLowerCase();
    const doctor = await this.doctors.findOne({ where: { email, active: true } });
    const passwordHash = doctor?.passwordHash ?? DUMMY_PASSWORD_HASH;
    const valid = await compare(dto.password, passwordHash);
    if (!doctor || !valid) {
      await this.audit.record('auth.login', 'doctor', null, {
        outcome: 'denied',
        metadata: { reason: 'invalid_credentials' },
        ipAddress: metadata.ipAddress,
      });
      throw new UnauthorizedException('Credenciales inválidas.');
    }

    const sessionToken = randomBytes(32).toString('base64url');
    const csrfToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.sessions.save({
      id: randomUUID(),
      doctorId: doctor.id,
      tokenHash: this.digest(sessionToken),
      csrfHash: this.digest(csrfToken),
      expiresAt,
      userAgent: metadata.userAgent ?? null,
      ipAddress: metadata.ipAddress ?? null,
      revokedAt: null,
    });
    const user = this.toUser(doctor);
    await this.audit.record(
      'auth.login',
      'doctor',
      { user, sessionId: '', csrfHash: '' },
      { resourceId: doctor.id, metadata: { role: doctor.role }, ipAddress: metadata.ipAddress },
    );
    return { user, sessionToken, csrfToken, expiresAt };
  }

  /** Rechaza sesiones expiradas o revocadas y cuentas desactivadas en cada petición. */
  async authenticate(sessionToken: string | undefined): Promise<AuthContext> {
    if (!sessionToken) throw new UnauthorizedException('Sesión requerida.');
    const session = await this.sessions.findOne({
      where: {
        tokenHash: this.digest(sessionToken),
        revokedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });
    if (!session) throw new UnauthorizedException('Sesión inválida o expirada.');
    const doctor = await this.doctors.findOne({ where: { id: session.doctorId, active: true } });
    if (!doctor) throw new UnauthorizedException('Cuenta inactiva.');
    return { user: this.toUser(doctor), sessionId: session.id, csrfHash: session.csrfHash };
  }

  async logout(context: AuthContext | null, ipAddress?: string | null) {
    if (context) {
      await this.sessions.update({ id: context.sessionId }, { revokedAt: new Date() });
      await this.audit.record('auth.logout', 'doctor', context, {
        resourceId: context.user.id,
        ipAddress,
      });
    }
  }

  async createDoctor(dto: CreateDoctorDto, context: AuthContext, ipAddress?: string | null) {
    const email = dto.email.trim().toLowerCase();
    try {
      const doctor = await this.doctors.save(
        this.doctors.create({
          id: randomUUID(),
          email,
          displayName: dto.displayName.trim(),
          passwordHash: await hash(dto.password, 12),
          role: 'doctor' as AuthRole,
          active: true,
        }),
      );
      await this.audit.record('doctor.create', 'doctor', context, {
        resourceId: doctor.id,
        metadata: { email: doctor.email },
        ipAddress,
      });
      return this.toUser(doctor);
    } catch (error) {
      if ((error as { driverError?: { code?: string } }).driverError?.code === '23505')
        throw new ConflictException('El correo ya está registrado.');
      throw error;
    }
  }

  private toUser(doctor: Doctor): AuthUser {
    return {
      id: doctor.id,
      email: doctor.email,
      displayName: doctor.displayName,
      role: doctor.role,
    };
  }
  private digest(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
