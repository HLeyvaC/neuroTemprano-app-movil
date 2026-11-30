import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class CreateAuthentication1760000003000 implements MigrationInterface {
  name = 'CreateAuthentication1760000003000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'doctors',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true },
          { name: 'email', type: 'varchar', length: '254', isUnique: true },
          { name: 'display_name', type: 'varchar', length: '120' },
          { name: 'password_hash', type: 'varchar', length: '100' },
          { name: 'role', type: 'varchar', length: '20' },
          { name: 'active', type: 'boolean', default: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );
    await queryRunner.query(
      `ALTER TABLE "doctors" ADD CONSTRAINT "CHK_doctors_role" CHECK ("role" IN ('admin', 'doctor'))`,
    );

    await queryRunner.createTable(
      new Table({
        name: 'auth_sessions',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true },
          { name: 'doctor_id', type: 'uuid' },
          { name: 'token_hash', type: 'varchar', length: '64', isUnique: true },
          { name: 'csrf_hash', type: 'varchar', length: '64' },
          { name: 'expires_at', type: 'timestamptz' },
          { name: 'user_agent', type: 'text', isNullable: true },
          { name: 'ip_address', type: 'inet', isNullable: true },
          { name: 'revoked_at', type: 'timestamptz', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );
    await queryRunner.createForeignKey(
      'auth_sessions',
      new TableForeignKey({
        name: 'FK_auth_sessions_doctor',
        columnNames: ['doctor_id'],
        referencedTableName: 'doctors',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
    await queryRunner.createIndex(
      'auth_sessions',
      new TableIndex({ name: 'IDX_auth_sessions_doctor', columnNames: ['doctor_id'] }),
    );
    await queryRunner.createIndex(
      'auth_sessions',
      new TableIndex({ name: 'IDX_auth_sessions_expiry', columnNames: ['expires_at'] }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'audit_events',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true },
          { name: 'actor_doctor_id', type: 'uuid', isNullable: true },
          { name: 'action', type: 'varchar', length: '80' },
          { name: 'resource_type', type: 'varchar', length: '60' },
          { name: 'resource_id', type: 'uuid', isNullable: true },
          { name: 'outcome', type: 'varchar', length: '20' },
          { name: 'metadata', type: 'jsonb', isNullable: true },
          { name: 'ip_address', type: 'inet', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );
    await queryRunner.createForeignKey(
      'audit_events',
      new TableForeignKey({
        name: 'FK_audit_events_actor',
        columnNames: ['actor_doctor_id'],
        referencedTableName: 'doctors',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );
    await queryRunner.createIndex(
      'audit_events',
      new TableIndex({
        name: 'IDX_audit_events_actor_date',
        columnNames: ['actor_doctor_id', 'created_at'],
      }),
    );

    const patients = await queryRunner.getTable('patients');
    if (patients && !patients.findColumnByName('owner_doctor_id')) {
      await queryRunner.addColumn(
        'patients',
        new TableColumn({ name: 'owner_doctor_id', type: 'uuid', isNullable: true }),
      );
      await queryRunner.createForeignKey(
        'patients',
        new TableForeignKey({
          name: 'FK_patients_owner_doctor',
          columnNames: ['owner_doctor_id'],
          referencedTableName: 'doctors',
          referencedColumnNames: ['id'],
          onDelete: 'SET NULL',
        }),
      );
      await queryRunner.createIndex(
        'patients',
        new TableIndex({ name: 'IDX_patients_owner_doctor', columnNames: ['owner_doctor_id'] }),
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const patients = await queryRunner.getTable('patients');
    if (patients?.findColumnByName('owner_doctor_id')) {
      await queryRunner.dropIndex('patients', 'IDX_patients_owner_doctor');
      await queryRunner.dropForeignKey('patients', 'FK_patients_owner_doctor');
      await queryRunner.dropColumn('patients', 'owner_doctor_id');
    }
    if (await queryRunner.hasTable('audit_events')) {
      await queryRunner.dropIndex('audit_events', 'IDX_audit_events_actor_date');
      await queryRunner.dropForeignKey('audit_events', 'FK_audit_events_actor');
      await queryRunner.dropTable('audit_events');
    }
    if (await queryRunner.hasTable('auth_sessions')) {
      await queryRunner.dropIndex('auth_sessions', 'IDX_auth_sessions_expiry');
      await queryRunner.dropIndex('auth_sessions', 'IDX_auth_sessions_doctor');
      await queryRunner.dropForeignKey('auth_sessions', 'FK_auth_sessions_doctor');
      await queryRunner.dropTable('auth_sessions');
    }
    if (await queryRunner.hasTable('doctors')) await queryRunner.dropTable('doctors');
  }
}
