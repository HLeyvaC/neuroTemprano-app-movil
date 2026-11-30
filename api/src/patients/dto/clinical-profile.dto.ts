import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { applyDecorators } from '@nestjs/common';

const Flag = () => applyDecorators(IsOptional(), IsIn(['yes', 'no', 'unknown']));
/** Definiciones de captura propias; las equivalencias con Mendeley requieren un diccionario aprobado. */
export class ClinicalProfileDto {
  @IsIn(['clinical', 'demo', 'unknown']) dataOrigin!: 'clinical' | 'demo' | 'unknown';
  @IsOptional() @Matches(/^[A-Za-z0-9_-]{2,80}$/) sourceReference?: string | null;
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  neonatalDischargeDate?: string | null;
  @Flag() maternalDiabetes?: string;
  @Flag() preeclampsia?: string;
  @Flag() maternalHypothyroidism?: string;
  @Flag() prematureRuptureOfMembranes?: string;
  @Flag() intrauterineGrowthRestriction?: string;
  @Flag() pregnancyComplication?: string;
  @Flag() maternalMedicationExposure?: string;
  @Flag() pneumothorax?: string;
  @Flag() necrotizingEnterocolitis?: string;
  @Flag() patentDuctusArteriosus?: string;
  @Flag() jaundice?: string;
  @Flag() meningitis?: string;
  @Flag() seizures?: string;
  @Flag() bronchopulmonaryDysplasia?: string;
  @Flag() resuscitationAtBirth?: string;
  @Flag() surfactant?: string;
  @Flag() nonInvasiveVentilation?: string;
  @Flag() congenitalAnomaly?: string;
  @Flag() cultureNegativeSepsis?: string;
  @IsOptional() @IsIn(['positive', 'negative', 'unknown']) bloodCulture?: string;
  @IsOptional() @IsIn(['positive', 'negative', 'unknown']) csfCulture?: string;
  @IsOptional() @IsIn(['normal', 'abnormal', 'unknown']) maternalUltrasound?: string;
  @IsOptional() @IsIn(['none', 'ppv', 'advanced', 'unknown']) resuscitationType?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(365) oxygenDurationDays?: number | null;
  @IsOptional() @IsIn(['days']) oxygenDurationUnit?: 'days' | null;
  @IsOptional() @IsNumber() @Min(0.01) headCircumferenceCm?: number | null;
  @IsOptional() @MaxLength(80) @Matches(/^[A-Za-z0-9_-]{2,80}$/) definitionsVersion?: string | null;
}
