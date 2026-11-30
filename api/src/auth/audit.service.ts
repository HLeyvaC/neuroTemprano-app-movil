import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { type EntityManager, Repository } from 'typeorm';
import { AuditEvent } from './entities/audit-event.entity';
import type { AuthContext } from './auth.types';

/** Persiste actor, acción y resultado; los metadatos deben excluir contraseñas y tokens. */
@Injectable()
export class AuditService {
  constructor(@InjectRepository(AuditEvent) private readonly events: Repository<AuditEvent>) {}

  async record(
    action: string,
    resourceType: string,
    context: AuthContext | null,
    options: {
      resourceId?: string;
      outcome?: AuditEvent['outcome'];
      metadata?: Record<string, unknown>;
      ipAddress?: string | null;
    } = {},
    manager?: EntityManager,
  ) {
    return (manager?.getRepository(AuditEvent) ?? this.events).save({
      id: randomUUID(),
      actorDoctorId: context?.user.id ?? null,
      action,
      resourceType,
      resourceId: options.resourceId ?? null,
      outcome: options.outcome ?? 'success',
      metadata: options.metadata ?? null,
      ipAddress: options.ipAddress ?? null,
    });
  }
}
