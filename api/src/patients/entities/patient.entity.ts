import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { ClinicalProfileDto } from '../dto/clinical-profile.dto';

@Entity('patients')
export class Patient {
  @Column({ name: 'is_simulated', type: 'boolean', default: true }) isSimulated!: boolean;
  @Column({ name: 'clinical_profile', type: 'jsonb', nullable: true })
  clinicalProfile!: ClinicalProfileDto | null;
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'anonymous_code', type: 'varchar' }) anonymousCode!: string;
  @Column({ name: 'birth_date', type: 'date' }) birthDate!: string;
  @Column({ name: 'registered_sex', type: 'varchar' }) registeredSex!: string;
  @Column({ name: 'gestational_age_weeks', type: 'smallint' }) gestationalAgeWeeks!: number;
  @Column({ name: 'gestational_age_days', type: 'smallint' }) gestationalAgeDays!: number;
  @Column({ name: 'birth_weight_grams', type: 'integer' }) birthWeightGrams!: number;
  @Column({ name: 'birth_route', type: 'varchar' }) birthRoute!: string;
  @Column({ name: 'apgar_one_minute', type: 'smallint' }) apgarOneMinute!: number;
  @Column({ name: 'apgar_five_minutes', type: 'smallint', nullable: true }) apgarFiveMinutes!: number | null;
  @Column({ name: 'hospital_stay_days', type: 'integer', nullable: true }) hospitalStayDays!:
    number | null;
  @Column({ type: 'varchar', nullable: true }) nicu!: string | null;
  @Column({ name: 'mechanical_ventilation', type: 'varchar', nullable: true })
  mechanicalVentilation!: string | null;
  @Column({ name: 'oxygen_therapy', type: 'varchar', nullable: true }) oxygenTherapy!:
    string | null;
  @Column({ type: 'varchar', nullable: true }) sepsis!: string | null;
  @Column({ name: 'intraventricular_hemorrhage', type: 'varchar', nullable: true })
  intraventricularHemorrhage!: string | null;
  @Column({ name: 'periventricular_leukomalacia', type: 'varchar', nullable: true })
  periventricularLeukomalacia!: string | null;
  @Column({ name: 'anonymized_observations', type: 'text', nullable: true })
  anonymizedObservations!: string | null;
  @Column({ name: 'owner_doctor_id', type: 'uuid', nullable: true }) ownerDoctorId!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}
