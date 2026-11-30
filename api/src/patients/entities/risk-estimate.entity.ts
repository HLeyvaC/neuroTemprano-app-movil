import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('risk_estimates')
export class RiskEstimate {
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'patient_id', type: 'uuid' }) patientId!: string;
  @CreateDateColumn({ name: 'calculated_at', type: 'timestamptz' }) calculatedAt!: Date;
  @Column({ name: 'provider_version', type: 'varchar', length: 30 }) providerVersion!: string;
  @Column({ type: 'varchar', length: 40 }) status!: string;
  @Column({ name: 'risk_level', type: 'varchar', length: 20, nullable: true }) riskLevel!:
    string | null;
  @Column({ type: 'jsonb' }) factors!: string[];
  @Column({ name: 'used_variables', type: 'jsonb' }) usedVariables!: Record<string, unknown>;
}
