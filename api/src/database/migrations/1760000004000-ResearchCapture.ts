import { MigrationInterface, QueryRunner } from 'typeorm';

/** Ampliación aditiva: los registros antiguos quedan sin validación ni autorización de investigación. */
export class ResearchCapture1760000004000 implements MigrationInterface {
  name = 'ResearchCapture1760000004000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE patients ADD COLUMN clinical_profile jsonb NULL`);
    await q.query(`ALTER TABLE motor_assessments
      ADD COLUMN bayley_result jsonb NULL,
      ADD COLUMN research_predictors jsonb NULL,
      ADD COLUMN evaluator_id uuid NULL REFERENCES doctors(id),
      ADD COLUMN validated_by uuid NULL REFERENCES doctors(id),
      ADD COLUMN validated_at timestamptz NULL,
      ADD CONSTRAINT CHK_assessment_validation CHECK ((validated_at IS NULL) = (validated_by IS NULL))`);
    await q.query(
      `CREATE UNIQUE INDEX UQ_bayley_assessment ON motor_assessments(patient_id, assessment_date, (bayley_result->>'instrumentVersion')) WHERE bayley_result IS NOT NULL`,
    );
    await q.query(`CREATE TABLE research_authorizations (
      id uuid PRIMARY KEY, patient_id uuid NOT NULL REFERENCES patients(id),
      protocol_code varchar(80) NOT NULL, institution_code varchar(80) NOT NULL,
      authorized boolean NOT NULL, basis varchar(40) NOT NULL,
      evidence_reference varchar(80) NOT NULL, actor_id uuid NOT NULL REFERENCES doctors(id),
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK (basis IN ('guardian_consent', 'approved_secondary_use')))`);
    await q.query(
      `CREATE INDEX IDX_research_authorization ON research_authorizations(patient_id, protocol_code, created_at DESC)`,
    );
    await q.query(`CREATE TABLE research_datasets (
      id uuid PRIMARY KEY, schema_version varchar(30) NOT NULL, protocol jsonb NOT NULL,
      content_hash varchar(64) NOT NULL, samples jsonb NOT NULL, quality jsonb NOT NULL, member_patient_ids jsonb NOT NULL,
      actor_id uuid NOT NULL REFERENCES doctors(id), created_at timestamptz NOT NULL DEFAULT now())`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE research_datasets');
    await q.query('DROP TABLE research_authorizations');
    await q.query('DROP INDEX UQ_bayley_assessment');
    await q.query(`ALTER TABLE motor_assessments DROP CONSTRAINT CHK_assessment_validation,
      DROP COLUMN validated_at, DROP COLUMN validated_by, DROP COLUMN evaluator_id,
      DROP COLUMN research_predictors, DROP COLUMN bayley_result`);
    await q.query('ALTER TABLE patients DROP COLUMN clinical_profile');
  }
}
