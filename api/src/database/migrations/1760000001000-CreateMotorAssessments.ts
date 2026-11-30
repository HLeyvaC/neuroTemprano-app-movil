import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class CreateMotorAssessments1760000001000 implements MigrationInterface {
  name = 'CreateMotorAssessments1760000001000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('motor_assessments')) return;
    await queryRunner.createTable(
      new Table({
        name: 'motor_assessments',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true },
          { name: 'patient_id', type: 'uuid' },
          { name: 'assessment_date', type: 'date' },
          { name: 'chronological_age_days', type: 'integer' },
          { name: 'corrected_age_days', type: 'integer' },
          { name: 'motor_observations', type: 'text' },
          { name: 'tone_documented', type: 'text', isNullable: true },
          { name: 'milestones_documented', type: 'text', isNullable: true },
          { name: 'bayley_documented', type: 'text', isNullable: true },
          { name: 'gmfcs_documented', type: 'smallint', isNullable: true },
          { name: 'notes', type: 'text', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
    );
    await queryRunner.createForeignKey(
      'motor_assessments',
      new TableForeignKey({
        name: 'FK_motor_assessments_patient',
        columnNames: ['patient_id'],
        referencedTableName: 'patients',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );
    await queryRunner.createIndex(
      'motor_assessments',
      new TableIndex({
        name: 'IDX_motor_assessments_patient_date',
        columnNames: ['patient_id', 'assessment_date'],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('motor_assessments'))) return;
    await queryRunner.dropIndex('motor_assessments', 'IDX_motor_assessments_patient_date');
    await queryRunner.dropForeignKey('motor_assessments', 'FK_motor_assessments_patient');
    await queryRunner.dropTable('motor_assessments');
  }
}
