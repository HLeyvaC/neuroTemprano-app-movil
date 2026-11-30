import { PatientsService } from './patients.service';
import { SimulationRiskProvider } from './simulation-risk.provider';

describe('Database summaries authorization', () => {
  const auth = (role: 'doctor' | 'admin') => ({
    user: { id: 'doctor-id', email: 'doctor@test', displayName: 'Doctor', role },
    sessionId: 'session',
    csrfHash: 'hash',
  });
  function service(query: jest.Mock) {
    return new PatientsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { query } as never,
      new SimulationRiskProvider(),
      {} as never,
    );
  }
  it('scopes every overview query to the doctor and returns persisted aggregates', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ patients: 2, assessments: 3, estimates: 4 }])
      .mockResolvedValueOnce([{ level: 'low', count: 1 }])
      .mockResolvedValueOnce([]);
    expect(await service(query).overview(auth('doctor'))).toEqual({
      patients: 2,
      assessments: 3,
      estimates: 4,
      distribution: [{ level: 'low', count: 1 }],
      recentEstimates: [],
    });
    for (const [sql, parameters] of query.mock.calls) {
      expect(sql).toContain('owner_doctor_id = $1');
      expect(parameters).toEqual(['doctor-id']);
    }
  });
  it('allows aggregate access across owners only for admin', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ patients: 0, assessments: 0, estimates: 0 }])
      .mockResolvedValue([]);
    await service(query).overview(auth('admin'));
    for (const [, parameters] of query.mock.calls) expect(parameters).toEqual([null]);
  });
  it('scopes activity counts and rows and applies page boundaries', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ total: 21 }])
      .mockResolvedValueOnce([]);
    expect(await service(query).activity({ page: 2, pageSize: 20 }, auth('doctor'))).toEqual({
      items: [],
      total: 21,
      page: 2,
      pageSize: 20,
      totalPages: 2,
    });
    expect(query.mock.calls[0][1]).toEqual(['doctor-id']);
    expect(query.mock.calls[1][1]).toEqual(['doctor-id', 20, 20]);
    for (const [sql] of query.mock.calls) expect(sql).toContain('p.owner_doctor_id = $1');
  });
});
