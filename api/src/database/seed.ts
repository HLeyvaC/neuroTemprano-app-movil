import 'dotenv/config';
import { hashSync } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import dataSource from './data-source';
import { Doctor } from '../auth/entities/doctor.entity';
import { PatientHistoryEvent } from '../patients/entities/patient-history-event.entity';
import { Patient } from '../patients/entities/patient.entity';

const seedPatients: Array<Partial<Patient>> = [
  {
    anonymousCode: 'NT-0001',
    birthDate: '2025-01-18',
    registeredSex: 'female',
    gestationalAgeWeeks: 30,
    gestationalAgeDays: 4,
    birthWeightGrams: 1420,
    birthRoute: 'cesarean',
    apgarOneMinute: 6,
    apgarFiveMinutes: 8,
    hospitalStayDays: 42,
    nicu: 'yes',
    mechanicalVentilation: 'no',
    oxygenTherapy: 'yes',
    sepsis: 'unknown',
    intraventricularHemorrhage: 'no',
    periventricularLeukomalacia: 'unknown',
    anonymizedObservations: 'Registro ficticio de demostración.',
  },
  {
    anonymousCode: 'NT-0002',
    birthDate: '2024-11-03',
    registeredSex: 'male',
    gestationalAgeWeeks: 34,
    gestationalAgeDays: 1,
    birthWeightGrams: 1980,
    birthRoute: 'vaginal',
    apgarOneMinute: 8,
    apgarFiveMinutes: 9,
    hospitalStayDays: 18,
    nicu: 'yes',
    mechanicalVentilation: 'no',
    oxygenTherapy: 'no',
    sepsis: 'no',
    intraventricularHemorrhage: 'no',
    periventricularLeukomalacia: 'no',
    anonymizedObservations: 'Registro ficticio de demostración.',
  },
  {
    anonymousCode: 'NT-0003',
    birthDate: '2025-03-22',
    registeredSex: 'unknown',
    gestationalAgeWeeks: 28,
    gestationalAgeDays: 6,
    birthWeightGrams: 1100,
    birthRoute: 'unknown',
    apgarOneMinute: 5,
    apgarFiveMinutes: 7,
    hospitalStayDays: null,
    nicu: 'yes',
    mechanicalVentilation: 'unknown',
    oxygenTherapy: 'yes',
    sepsis: 'unknown',
    intraventricularHemorrhage: 'unknown',
    periventricularLeukomalacia: null,
    anonymizedObservations: 'Registro ficticio de demostración.',
  },
];

/** Crea datos ficticios en una transacción; exige DEMO_MODE=true y reutiliza registros existentes. */
async function seed(): Promise<void> {
  if (process.env.DEMO_MODE !== 'true')
    throw new Error('El seed ficticio requiere DEMO_MODE=true.');
  await dataSource.initialize();
  try {
    await dataSource.transaction(async (manager) => {
      const patients = manager.getRepository(Patient);
      const events = manager.getRepository(PatientHistoryEvent);
      const doctors = manager.getRepository(Doctor);
      await ensureDoctor(
        doctors,
        'admin@neurotemprano.demo',
        'Administración demo',
        'AdminDemo123!',
        'admin',
      );
      const demoDoctor = await ensureDoctor(
        doctors,
        'doctor@neurotemprano.demo',
        'Dr. Alex Rivera',
        'DoctorDemo123!',
        'doctor',
      );
      for (const values of seedPatients) {
        let patient = await patients.findOne({ where: { anonymousCode: values.anonymousCode } });
        if (!patient) {
          patient = patients.create({ ...values, id: randomUUID(), ownerDoctorId: demoDoctor.id });
          patient = await patients.save(patient);
        } else if (!patient.ownerDoctorId) {
          patient.ownerDoctorId = demoDoctor.id;
          await patients.save(patient);
        }
        const event = await events.findOne({
          where: { patientId: patient.id, eventType: 'patient.created' },
        });
        if (!event) {
          await events.save({
            id: randomUUID(),
            patientId: patient.id,
            eventType: 'patient.created',
            occurredOn: patient.birthDate,
            description: 'Semilla ficticia idempotente.',
          });
        }
      }
    });
    console.log(`Seed completed: ${seedPatients.length} demo patients ensured.`);
  } finally {
    await dataSource.destroy();
  }
}

async function ensureDoctor(
  repository: ReturnType<typeof dataSource.getRepository<Doctor>>,
  email: string,
  displayName: string,
  password: string,
  role: 'admin' | 'doctor',
) {
  let doctor = await repository.findOne({ where: { email } });
  if (!doctor)
    doctor = await repository.save(
      repository.create({
        id: randomUUID(),
        email,
        displayName,
        passwordHash: hashSync(password, 12),
        role,
        active: true,
      }),
    );
  return doctor;
}

void seed();
