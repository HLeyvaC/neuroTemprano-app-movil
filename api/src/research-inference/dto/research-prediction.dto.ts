import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { DISCHARGE_SCHEMA } from '../../patients/discharge-contract';

// No numeric coercion: Python's strict contract rejects strings and booleans.
export class ResearchFeaturesDto {
  @ValidateIf((_object, value) => value != null)
  @IsNumber({}, { message: 'La edad gestacional debe ser numérica.' })
  @Min(20, { message: 'La edad gestacional debe ser de al menos 20 semanas.' })
  @Max(37, { message: 'gestational_age_weeks debe ser menor que 37.' })
  gestational_age_weeks: number | null = null;

  @ValidateIf((_object, value) => value != null)
  @IsNumber({}, { message: 'El peso al nacer debe ser numérico.' })
  @Min(0, { message: 'El peso al nacer debe ser mayor que 0 g.' })
  @Max(7000, { message: 'El peso al nacer debe ser de hasta 7000 g.' })
  birth_weight_g: number | null = null;

  @ValidateIf((_object, value) => value != null)
  @IsInt({ message: 'El Apgar a los cinco minutos debe ser entero.' })
  @Min(0, { message: 'El Apgar debe estar entre 0 y 10.' })
  @Max(10, { message: 'El Apgar debe estar entre 0 y 10.' })
  apgar_5min: number | null = null;

  @ValidateIf((_object, value) => value != null)
  @IsIn(['male', 'female'], { message: 'El sexo debe ser masculino, femenino o sin dato.' })
  sex: 'male' | 'female' | null = null;

  @ValidateIf((_object, value) => value != null)
  @IsNumber({}, { message: 'La duración de hospitalización debe ser numérica.' })
  @Min(0, { message: 'La duración de hospitalización debe estar entre 0 y 365 días.' })
  @Max(365, { message: 'La duración de hospitalización debe estar entre 0 y 365 días.' })
  hospitalization_days: number | null = null;

  @ValidateIf((_object, value) => value != null)
  @IsNumber({}, { message: 'La duración de oxigenoterapia debe ser numérica.' })
  @Min(0, { message: 'La duración de oxigenoterapia debe estar entre 0 y 365 días.' })
  @Max(365, { message: 'La duración de oxigenoterapia debe estar entre 0 y 365 días.' })
  oxygen_days: number | null = null;
}

export class ConfirmResearchUseDto {
  @IsIn([true], { message: 'Confirma el uso experimental de investigación.' })
  research_use_confirmed!: true;
}

export class ResearchPredictionDto extends ConfirmResearchUseDto {
  @IsIn([DISCHARGE_SCHEMA], { message: 'El esquema de inferencia debe ser nt-discharge-v0.1.' })
  schema_version!: typeof DISCHARGE_SCHEMA;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean({ message: 'Indica con verdadero o falso si los datos son ficticios.' })
  is_simulated?: boolean;

  @IsDefined({ message: 'Se requieren los predictores de inferencia.' })
  @IsObject({ message: 'Los predictores de inferencia deben enviarse como objeto.' })
  @ValidateNested()
  @Type(() => ResearchFeaturesDto)
  features!: ResearchFeaturesDto;
}
