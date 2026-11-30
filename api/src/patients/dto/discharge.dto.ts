import { IsDateString, IsIn, IsUUID, Matches } from 'class-validator';

export class FreezeDischargeDto {
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/)
  predictionAt!: string;

  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/)
  featuresAvailableAt!: string;

  @Matches(/^[A-Za-z0-9_-]{2,80}$/) sourceReference!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) cohort!: string;
  @IsIn([true]) confirmAtDischarge!: boolean;
}
export class DemoExportDto {
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) cohort!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) protocolCode!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) institutionCode!: string;
}
export class ReviewDischargeDto {
  @IsUUID() assessmentId!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) protocolCode!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) institutionCode!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) evidenceReference!: string;
  @IsIn([true]) confirmDocumentedOutcome!: boolean;
  @IsIn([true]) confirmScientificEquivalence!: boolean;
}
