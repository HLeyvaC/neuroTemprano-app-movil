import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BayleyResultDto } from './dto/bayley-result.dto';
import { ClinicalProfileDto } from './dto/clinical-profile.dto';
import { ValidateAssessmentDto } from './dto/research.dto';

describe('Structured clinical DTOs', () => {
  it('rejects duplicate domains and unknown result categories', async () => {
    const result = {
      domain: 'fine_motor',
      category: 'predicted_high',
      scoreType: 'category_only',
      interpretationRule: 'criterion-v1',
    };
    expect(
      (
        await validate(
          plainToInstance(BayleyResultDto, {
            instrumentVersion: 'III',
            evidenceReference: 'evidence-v1',
            results: [result, result],
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
  it('requires both explicit clinical and temporal confirmations', async () => {
    expect(
      (
        await validate(
          plainToInstance(ValidateAssessmentDto, {
            confirmClinicalResult: true,
            confirmPredictorsAtDischarge: false,
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
    expect((await validate(plainToInstance(ValidateAssessmentDto, {}))).length).toBeGreaterThan(0);
  });
  it('rejects arbitrary category codes and negative treatment durations', async () => {
    expect(
      (
        await validate(
          plainToInstance(ClinicalProfileDto, {
            dataOrigin: 'clinical',
            congenitalAnomaly: '34',
            oxygenDurationDays: -1,
          }),
        )
      ).length,
    ).toBeGreaterThan(0);
  });
});
