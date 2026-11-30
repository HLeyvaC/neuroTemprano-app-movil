import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class CreateRiskEstimates1760000002000 implements MigrationInterface {
  name = 'CreateRiskEstimates1760000002000';
  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('risk_estimates')) return;
    await queryRunner.createTable(
      new Table({
        name: 'risk_estimates',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true },
          { name: 'patient_id', type: 'uuid' },
          { name: 'calculated_at', type: 'timestamptz', default: 'now()' },
          { name: 'provider_version', type: 'varchar', length: '30' },
          { name: 'status', type: 'varchar', length: '40' },
          { name: 'risk_level', type: 'varchar', length: '20', isNullable: true },
          { name: 'factors', type: 'jsonb' },
          { name: 'used_variables', type: 'jsonb' },
        ],
      }),
    );
    await queryRunner.createForeignKey(
      'risk_estimates',
      new TableForeignKey({
        name: 'FK_risk_estimates_patient',
        columnNames: ['patient_id'],
        referencedTableName: 'patients',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );
    await queryRunner.createIndex(
      'risk_estimates',
      new TableIndex({
        name: 'IDX_risk_estimates_patient_date',
        columnNames: ['patient_id', 'calculated_at'],
      }),
    );
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('risk_estimates'))) return;
    await queryRunner.dropIndex('risk_estimates', 'IDX_risk_estimates_patient_date');
    await queryRunner.dropForeignKey('risk_estimates', 'FK_risk_estimates_patient');
    await queryRunner.dropTable('risk_estimates');
  }
}
