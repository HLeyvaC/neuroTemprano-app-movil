import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MotorAssessment } from './entities/motor-assessment.entity';
import { Patient } from './entities/patient.entity';
import { PatientHistoryEvent } from './entities/patient-history-event.entity';
import { RiskEstimate } from './entities/risk-estimate.entity';
import { PatientsController } from './patients.controller';
import { PatientsService } from './patients.service';
import { RISK_PROVIDER } from './risk.types';
import { SimulationRiskProvider } from './simulation-risk.provider';
import { AuthModule } from '../auth/auth.module';
import { ResearchController } from './research.controller';
import { ResearchService } from './research.service';
import { DischargeService } from './discharge.service';
import { DischargeController } from './discharge.controller';
import { ResearchInferenceModule } from '../research-inference/research-inference.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Patient, MotorAssessment, PatientHistoryEvent, RiskEstimate]),
    AuthModule,
    ResearchInferenceModule,
  ],
  controllers: [PatientsController, ResearchController, DischargeController],
  providers: [
    PatientsService,
    ResearchService,
    DischargeService,
    { provide: RISK_PROVIDER, useClass: SimulationRiskProvider },
  ],
})
export class PatientsModule {}
