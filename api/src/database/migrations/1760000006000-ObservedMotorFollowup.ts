import { MigrationInterface, QueryRunner } from 'typeorm';

export class ObservedMotorFollowup1760000006000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE motor_assessments
      ADD COLUMN observed_result jsonb NULL,
      ADD COLUMN source_reference varchar(80) NULL,
      ADD CONSTRAINT CHK_observed_motor_result CHECK (
        observed_result IS NULL OR (source_reference IS NOT NULL AND bayley_result IS NULL)
      )`);
  }

  async down(): Promise<void> {
    throw new Error('La reversión requiere un plan de resguardo de los seguimientos registrados.');
  }
}
