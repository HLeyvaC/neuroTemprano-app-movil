import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { BIRTH_ROUTE_VALUES, REGISTERED_SEX_VALUES, TRI_STATE_VALUES } from '../patient.types';
import type { BirthRoute, RegisteredSex, TriState } from '../patient.types';
import { IsPrematureGestation } from '../validators/premature-gestation.validator';
import { ClinicalProfileDto } from './clinical-profile.dto';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export class CreatePatientDto {
  @ApiPropertyOptional({ type: ClinicalProfileDto, nullable: true })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ClinicalProfileDto)
  clinicalProfile?: ClinicalProfileDto | null;
  @ApiProperty({ example: 'NT-0043' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Za-z0-9-]{2,40}$/)
  anonymousCode!: string;

  @ApiProperty({ example: '2025-02-14', description: 'Fecha local sin zona horaria.' })
  @IsString()
  @Matches(datePattern, { message: 'birthDate debe usar YYYY-MM-DD.' })
  @IsDateString({ strict: true })
  birthDate!: string;

  @ApiProperty({ enum: REGISTERED_SEX_VALUES })
  @IsEnum(REGISTERED_SEX_VALUES)
  registeredSex!: RegisteredSex;

  @ApiProperty({
    example: 30,
    description: 'Regla técnica del prototipo; no es un criterio clínico validado.',
  })
  @IsInt()
  @IsPrematureGestation()
  gestationalAgeWeeks!: number;

  @ApiProperty({ example: 4 })
  @IsInt()
  @Min(0)
  @Max(6)
  gestationalAgeDays!: number;

  @ApiProperty({ example: 1450 })
  @IsInt()
  @Min(1)
  birthWeightGrams!: number;

  @ApiProperty({ enum: BIRTH_ROUTE_VALUES })
  @IsEnum(BIRTH_ROUTE_VALUES)
  birthRoute!: BirthRoute;

  @ApiProperty({ example: 7 })
  @IsInt()
  @Min(0)
  @Max(10)
  apgarOneMinute!: number;

  @ApiPropertyOptional({ example: 8, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  apgarFiveMinutes?: number | null;

  @ApiPropertyOptional({ nullable: true, example: 35 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  hospitalStayDays?: number | null;

  @ApiPropertyOptional({ enum: TRI_STATE_VALUES, nullable: true })
  @IsOptional()
  @IsEnum(TRI_STATE_VALUES)
  nicu?: TriState | null;

  @ApiPropertyOptional({ enum: TRI_STATE_VALUES, nullable: true })
  @IsOptional()
  @IsEnum(TRI_STATE_VALUES)
  mechanicalVentilation?: TriState | null;

  @ApiPropertyOptional({ enum: TRI_STATE_VALUES, nullable: true })
  @IsOptional()
  @IsEnum(TRI_STATE_VALUES)
  oxygenTherapy?: TriState | null;

  @ApiPropertyOptional({ enum: TRI_STATE_VALUES, nullable: true })
  @IsOptional()
  @IsEnum(TRI_STATE_VALUES)
  sepsis?: TriState | null;

  @ApiPropertyOptional({ enum: TRI_STATE_VALUES, nullable: true })
  @IsOptional()
  @IsEnum(TRI_STATE_VALUES)
  intraventricularHemorrhage?: TriState | null;

  @ApiPropertyOptional({ enum: TRI_STATE_VALUES, nullable: true })
  @IsOptional()
  @IsEnum(TRI_STATE_VALUES)
  periventricularLeukomalacia?: TriState | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Texto anonimizado; no incluir nombres ni identificadores.',
  })
  @IsOptional()
  @IsString()
  anonymizedObservations?: string | null;
}
