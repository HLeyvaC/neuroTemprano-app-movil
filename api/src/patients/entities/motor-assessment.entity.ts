import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';
import type { BayleyResultDto } from '../dto/bayley-result.dto';
import type { ObservedMotorResultDto } from '../dto/observed-motor-result.dto';

@Entity('motor_assessments')
export class MotorAssessment {
  @Column({ name: 'bayley_result', type: 'jsonb', nullable: true })
  bayleyResult!: BayleyResultDto | null;
  @Column({ name: 'observed_result', type: 'jsonb', nullable: true })
  observedResult!: ObservedMotorResultDto | null;
  @Column({ name: 'source_reference', type: 'varchar', length: 80, nullable: true })
  sourceReference!: string | null;
  @Column({ name: 'research_predictors', type: 'jsonb', nullable: true })
  researchPredictors!: Record<string, unknown> | null;
  @Column({ name: 'evaluator_id', type: 'uuid', nullable: true }) evaluatorId!: string | null;
  @Column({ name: 'validated_by', type: 'uuid', nullable: true }) validatedBy!: string | null;
  @Column({ name: 'validated_at', type: 'timestamptz', nullable: true }) validatedAt!: Date | null;
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'patient_id', type: 'uuid' }) patientId!: string;
  @Column({ name: 'assessment_date', type: 'date' }) assessmentDate!: string;
  @Column({ name: 'chronological_age_days', type: 'integer' }) chronologicalAgeDays!: number;
  @Column({ name: 'corrected_age_days', type: 'integer' }) correctedAgeDays!: number;
  @Column({ name: 'motor_observations', type: 'text' }) motorObservations!: string;
  @Column({ name: 'tone_documented', type: 'text', nullable: true }) toneDocumented!: string | null;
  @Column({ name: 'milestones_documented', type: 'text', nullable: true }) milestonesDocumented!:
    string | null;
  @Column({ name: 'bayley_documented', type: 'text', nullable: true }) bayleyDocumented!:
    string | null;
  @Column({ name: 'gmfcs_documented', type: 'smallint', nullable: true }) gmfcsDocumented!:
    number | null;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
}
