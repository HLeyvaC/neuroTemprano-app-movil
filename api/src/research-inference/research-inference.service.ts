import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  assertFeatures,
  DISCHARGE_SCHEMA,
  isResearchPrediction,
  type DischargeFeatures,
  type ResearchPrediction,
} from '../patients/discharge-contract';
import { mlConfiguration } from './ml-configuration';
import { matchesResearchCandidate } from './research-candidate';

const PREDICTORS = [
  'gestational_age_weeks',
  'birth_weight_g',
  'apgar_5min',
  'sex',
  'hospitalization_days',
  'oxygen_days',
] as const satisfies ReadonlyArray<keyof DischargeFeatures>;

/** Stateless research adapter. Does not access patients, training labels or the database. */
@Injectable()
export class ResearchInferenceService {
  private readonly endpoint: URL;
  private readonly timeout: number;
  constructor(config: ConfigService) {
    const settings = mlConfiguration(config.get('ML_API_URL'), config.get('ML_API_TIMEOUT_MS'));
    this.endpoint = new URL('/predict', settings.url);
    this.timeout = settings.timeout;
  }
  async predict(features: DischargeFeatures): Promise<ResearchPrediction> {
    if (features.gestational_age_weeks == null || features.birth_weight_g == null)
      throw new UnprocessableEntityException('Faltan la edad gestacional o el peso al nacer.');
    if (
      Object.keys(features).length !== PREDICTORS.length ||
      PREDICTORS.some((key) => !Object.hasOwn(features, key)) ||
      ![null, 'male', 'female'].includes(features.sex)
    )
      throw new UnprocessableEntityException('Los predictores están fuera del contrato de alta.');
    try {
      assertFeatures(features);
    } catch (error) {
      throw new UnprocessableEntityException(
        error instanceof Error ? error.message : 'Revisa los valores de los predictores.',
      );
    }

    const request = {
      schema_version: DISCHARGE_SCHEMA,
      research_use_confirmed: true,
      features,
    };
    const missing = PREDICTORS.filter((key) => features[key] === null);
    const signal = AbortSignal.timeout(this.timeout);
    let response: Response;
    let result: unknown;
    try {
      response = await fetch(this.endpoint, {
        method: 'POST',
        redirect: 'error',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (!response.ok) await response.body?.cancel();
    } catch {
      if (signal.aborted)
        throw new GatewayTimeoutException('Se agotó el tiempo de espera del servicio Python.');
      throw new ServiceUnavailableException('No fue posible consultar el servicio Python.');
    }
    if (response.status === 422)
      throw new UnprocessableEntityException(
        'El servicio Python rechazó los datos de inferencia (422).',
      );
    if (response.status === 503)
      throw new ServiceUnavailableException(
        'Servicio Python sin candidato disponible para investigación.',
      );
    if (!response.ok)
      throw new BadGatewayException('Respuesta HTTP inesperada del servicio Python.');
    try {
      result = await response.json();
    } catch {
      if (signal.aborted)
        throw new GatewayTimeoutException('Se agotó el tiempo de espera del servicio Python.');
      throw new BadGatewayException('El servicio Python no devolvió un JSON válido.');
    }
    if (
      !isResearchPrediction(result) ||
      !matchesResearchCandidate(result) ||
      result.missing_predictors.length !== missing.length ||
      missing.some((key) => !result.missing_predictors.includes(key))
    )
      throw new BadGatewayException('Respuesta Python fuera del contrato de investigación.');
    return result;
  }
}
