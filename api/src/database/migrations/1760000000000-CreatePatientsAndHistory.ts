import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class CreatePatientsAndHistory1760000000000 implements MigrationInterface {
  name = 'CreatePatientsAndHistory1760000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'patients',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true },
          { name: 'anonymous_code', type: 'varchar', length: '40', isUnique: true },
          { name: 'birth_date', type: 'date' },
          { name: 'registered_sex', type: 'varchar', length: '20' },
          { name: 'gestational_age_weeks', type: 'smallint' },
          { name: 'gestational_age_days', type: 'smallint' },
          { name: 'birth_weight_grams', type: 'integer' },
          { name: 'birth_route', type: 'varchar', length: '20' },
          { name: 'apgar_one_minute', type: 'smallint' },
          { name: 'apgar_five_minutes', type: 'smallint' },
          { name: 'hospital_stay_days', type: 'integer', isNullable: true },
          { name: 'nicu', type: 'varchar', length: '10', isNullable: true },
          { name: 'mechanical_ventilation', type: 'varchar', length: '10', isNullable: true },
          { name: 'oxygen_therapy', type: 'varchar', length: '10', isNullable: true },
          { name: 'sepsis', type: 'varchar', length: '10', isNullable: true },
          { name: 'intraventricular_hemorrhage', type: 'varchar', length: '10', isNullable: true },
          { name: 'periventricular_leukomalacia', type: 'varchar', length: '10', isNullable: true },
          { name: 'anonymized_observations', type: 'text', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
    );
    await queryRunner.query(`
      ALTER TABLE "patients"
      ADD CONSTRAINT "CHK_patients_gestation" CHECK ("gestational_age_weeks" BETWEEN 22 AND 36 AND "gestational_age_days" BETWEEN 0 AND 6),
      ADD CONSTRAINT "CHK_patients_weight" CHECK ("birth_weight_grams" > 0),
      ADD CONSTRAINT "CHK_patients_apgar" CHECK ("apgar_one_minute" BETWEEN 0 AND 10 AND "apgar_five_minutes" BETWEEN 0 AND 10),
      ADD CONSTRAINT "CHK_patients_stay" CHECK ("hospital_stay_days" IS NULL OR "hospital_stay_days" >= 0),
      ADD CONSTRAINT "CHK_patients_sex" CHECK ("registered_sex" IN ('female', 'male', 'intersex', 'unknown')),
      ADD CONSTRAINT "CHK_patients_route" CHECK ("birth_route" IN ('vaginal', 'cesarean', 'unknown')),
      ADD CONSTRAINT "CHK_patients_tri_state" CHECK (
        ("nicu" IS NULL OR "nicu" IN ('yes', 'no', 'unknown')) AND
        ("mechanical_ventilation" IS NULL OR "mechanical_ventilation" IN ('yes', 'no', 'unknown')) AND
        ("oxygen_therapy" IS NULL OR "oxygen_therapy" IN ('yes', 'no', 'unknown')) AND
        ("sepsis" IS NULL OR "sepsis" IN ('yes', 'no', 'unknown')) AND
        ("intraventricular_hemorrhage" IS NULL OR "intraventricular_hemorrhage" IN ('yes', 'no', 'unknown')) AND
        ("periventricular_leukomalacia" IS NULL OR "periventricular_leukomalacia" IN ('yes', 'no', 'unknown'))
      )
    `);

    await queryRunner.createTable(
      new Table({
        name: 'patient_history_events',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true },
          { name: 'patient_id', type: 'uuid' },
          { name: 'event_type', type: 'varchar', length: '40' },
          { name: 'occurred_on', type: 'date' },
          { name: 'description', type: 'text', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
    );
    await queryRunner.createForeignKey(
      'patient_history_events',
      new TableForeignKey({
        name: 'FK_patient_history_events_patient',
        columnNames: ['patient_id'],
        referencedTableName: 'patients',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );
    await queryRunner.createIndex(
      'patient_history_events',
      new TableIndex({ name: 'IDX_patient_history_events_patient', columnNames: ['patient_id'] }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex('patient_history_events', 'IDX_patient_history_events_patient');
    await queryRunner.dropForeignKey('patient_history_events', 'FK_patient_history_events_patient');
    await queryRunner.dropTable('patient_history_events');
    await queryRunner.dropTable('patients');
  }
}
