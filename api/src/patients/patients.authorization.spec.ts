import { PatientsService } from './patients.service';
import { SimulationRiskProvider } from './simulation-risk.provider';

describe('PatientsService authorization scope', () => {
  const patient = {
    id: 'patient-id',
    ownerDoctorId: 'doctor-id',
    birthDate: '2025-01-01',
    gestationalAgeWeeks: 30,
    gestationalAgeDays: 0,
  };
  const auth = (role: 'admin' | 'doctor', id: string) => ({
    user: { id, email: `${id}@test`, displayName: id, role },
    sessionId: 'session',
    csrfHash: 'hash',
  });

  it('scopes doctor detail queries to the owner', async () => {
    const patients = { findOne: jest.fn().mockResolvedValue(patient) };
    const service = new PatientsService(
      patients as never,
      { find: jest.fn().mockResolvedValue([]) } as never,
      { find: jest.fn().mockResolvedValue([]) } as never,
      { find: jest.fn().mockResolvedValue([]) } as never,
      {} as never,
      new SimulationRiskProvider(),
      { record: jest.fn() } as never,
    );
    await service.detail('patient-id', auth('doctor', 'doctor-id'));
    expect(patients.findOne).toHaveBeenCalledWith({
      where: { id: 'patient-id', ownerDoctorId: 'doctor-id' },
    });
  });

  it('allows admin detail queries without an owner restriction', async () => {
    const patients = { findOne: jest.fn().mockResolvedValue(patient) };
    const service = new PatientsService(
      patients as never,
      { find: jest.fn().mockResolvedValue([]) } as never,
      { find: jest.fn().mockResolvedValue([]) } as never,
      { find: jest.fn().mockResolvedValue([]) } as never,
      {} as never,
      new SimulationRiskProvider(),
      { record: jest.fn() } as never,
    );
    await service.detail('patient-id', auth('admin', 'admin-id'));
    expect(patients.findOne).toHaveBeenCalledWith({ where: { id: 'patient-id' } });
  });
});
