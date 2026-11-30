import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('audit_events')
export class AuditEvent {
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'actor_doctor_id', type: 'uuid', nullable: true }) actorDoctorId!: string | null;
  @Column({ type: 'varchar', length: 80 }) action!: string;
  @Column({ name: 'resource_type', type: 'varchar', length: 60 }) resourceType!: string;
  @Column({ name: 'resource_id', type: 'uuid', nullable: true }) resourceId!: string | null;
  @Column({ type: 'varchar', length: 20 }) outcome!: 'success' | 'denied' | 'failure';
  @Column({ type: 'jsonb', nullable: true }) metadata!: Record<string, unknown> | null;
  @Column({ name: 'ip_address', type: 'inet', nullable: true }) ipAddress!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
}
