import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditService } from '../auth/audit.service';
import type { AuthContext } from '../auth/auth.types';
import type { DischargeFeatures, ResearchPrediction } from '../patients/discharge-contract';
import type { ResearchPredictionDto } from './dto/research-prediction.dto';
import { RESEARCH_CANDIDATE } from './research-candidate';
import { ResearchInferenceService } from './research-inference.service';

const ACTION = 'research.predict.standalone';
const RESOURCE = 'research_prediction';

export interface StandalonePredictionRecord {
  id: string;
  actorId: string;
  createdAt: Date;
  features: DischargeFeatures;
  isSimulated: boolean | null;
  predictionTime: typeof RESEARCH_CANDIDATE.predictionTime;
  protocolId: typeof RESEARCH_CANDIDATE.protocolId;
  result: ResearchPrediction;
}

@Injectable()
export class StandaloneResearchService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly inference: ResearchInferenceService,
  ) {}

  async predict(dto: ResearchPredictionDto, auth: AuthContext) {
    const result = await this.inference.predict(dto.features);
    const metadata = {
      features: dto.features,
      isSimulated: dto.is_simulated ?? null,
      predictionTime: RESEARCH_CANDIDATE.predictionTime,
      protocolId: RESEARCH_CANDIDATE.protocolId,
    };
    const event = await this.audit.record(ACTION, RESOURCE, auth, {
      metadata: { ...metadata, result },
    });
    return {
      id: event.id,
      actorId: auth.user.id,
      createdAt: event.createdAt,
      ...metadata,
      ...result,
    };
  }

  history(auth: AuthContext): Promise<StandalonePredictionRecord[]> {
    return this.dataSource.query(
      `SELECT id, actor_doctor_id AS "actorId", created_at AS "createdAt",
        metadata->'features' AS features, metadata->'isSimulated' AS "isSimulated",
        metadata->>'predictionTime' AS "predictionTime", metadata->>'protocolId' AS "protocolId",
        metadata->'result' AS result
       FROM audit_events
       WHERE actor_doctor_id=$1 AND action=$2 AND resource_type=$3 AND outcome='success'
       ORDER BY created_at DESC, id DESC`,
      [auth.user.id, ACTION, RESOURCE],
    );
  }
}
