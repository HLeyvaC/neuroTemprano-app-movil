import { IsBoolean, IsIn, IsInt, Matches, Max, Min } from 'class-validator';
import type { ResearchProtocol } from '../research-data';

export class ResearchAuthorizationDto {
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) protocolCode!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) institutionCode!: string;
  @IsBoolean() authorized!: boolean;
  @IsIn(['guardian_consent', 'approved_secondary_use']) basis!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) evidenceReference!: string;
}
export class ValidateAssessmentDto {
  @IsIn([true]) confirmClinicalResult!: boolean;
  @IsIn([true]) confirmPredictorsAtDischarge!: boolean;
}
export class ResearchProtocolDto implements ResearchProtocol {
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) protocolCode!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) institutionCode!: string;
  @IsIn(['fine_motor', 'gross_motor']) domain!: 'fine_motor' | 'gross_motor';
  @IsIn(['III', 'IV']) instrumentVersion!: 'III' | 'IV';
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) interpretationRule!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) definitionsVersion!: string;
  @IsInt() @Min(0) @Max(3650) minCorrectedAgeDays!: number;
  @IsInt() @Min(0) @Max(3650) maxCorrectedAgeDays!: number;
}
