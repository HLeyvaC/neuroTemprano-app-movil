import { MigrationInterface, QueryRunner } from 'typeorm';

/** No backfill: legacy follow-up captures cannot establish availability at discharge. */
export class DischargeSnapshots1760000005000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE patients ALTER COLUMN apgar_five_minutes DROP NOT NULL`);
    await q.query(`ALTER TABLE patients ADD COLUMN is_simulated boolean NOT NULL DEFAULT true`);
    await q.query(`CREATE TABLE discharge_snapshots (
      id uuid PRIMARY KEY, patient_id uuid NOT NULL UNIQUE REFERENCES patients(id),
      schema_version text NOT NULL CHECK (schema_version = 'nt-discharge-v0.1'),
      subject_key uuid NOT NULL UNIQUE, cohort varchar(80) NOT NULL,
      prediction_at timestamptz NOT NULL, features_available_at timestamptz NOT NULL,
      is_simulated boolean NOT NULL, features jsonb NOT NULL, provenance jsonb NOT NULL,
      actor_id uuid NOT NULL REFERENCES doctors(id), created_at timestamptz NOT NULL DEFAULT now(),
      CHECK (features_available_at <= prediction_at))`);
    await q.query(`CREATE TABLE discharge_predictions (
      id uuid PRIMARY KEY, snapshot_id uuid NOT NULL REFERENCES discharge_snapshots(id),
      result jsonb NOT NULL, actor_id uuid NOT NULL REFERENCES doctors(id),
      created_at timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE discharge_reviews (
      id uuid PRIMARY KEY, snapshot_id uuid NOT NULL REFERENCES discharge_snapshots(id),
      assessment_id uuid NOT NULL REFERENCES motor_assessments(id),
      protocol_code varchar(80) NOT NULL, institution_code varchar(80) NOT NULL,
      evidence_reference varchar(80) NOT NULL, actor_id uuid NOT NULL REFERENCES doctors(id),
      created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(snapshot_id, protocol_code, institution_code))`);
    await q.query(`CREATE FUNCTION nt_reject_immutable_change() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Immutable research record'; END; $$`);
    for (const table of ['discharge_snapshots', 'discharge_predictions', 'discharge_reviews'])
      await q.query(`CREATE TRIGGER immutable_record BEFORE UPDATE OR DELETE ON ${table}
        FOR EACH ROW EXECUTE FUNCTION nt_reject_immutable_change()`);
    await q.query(`CREATE FUNCTION nt_preserve_simulated() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF OLD.is_simulated AND NOT NEW.is_simulated THEN
        RAISE EXCEPTION 'Simulated records cannot become real'; END IF; RETURN NEW; END; $$`);
    await q.query(`CREATE TRIGGER preserve_simulated BEFORE UPDATE ON patients
      FOR EACH ROW EXECUTE FUNCTION nt_preserve_simulated()`);
  }
  async down(): Promise<void> {
    throw new Error('Rollback requires an explicit archival plan; research records are immutable.');
  }
}
