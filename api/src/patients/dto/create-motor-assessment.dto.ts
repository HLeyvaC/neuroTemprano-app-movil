import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsDefined,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BayleyResultDto } from './bayley-result.dto';
import { ObservedMotorResultDto } from './observed-motor-result.dto';

export class CreateMotorAssessmentDto {
  @ApiPropertyOptional({ type: BayleyResultDto, nullable: true })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => BayleyResultDto)
  bayleyResult?: BayleyResultDto | null;

  @ApiPropertyOptional({ type: ObservedMotorResultDto, nullable: true })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ObservedMotorResultDto)
  observedResult?: ObservedMotorResultDto | null;

  @ApiPropertyOptional({ example: 'VISITA-004', nullable: true })
  @ValidateIf(
    (dto: CreateMotorAssessmentDto, value: unknown) => dto.observedResult != null || value != null,
  )
  @IsDefined({ message: 'La evaluación con instrumento requiere una referencia de procedencia.' })
  @Matches(/^[A-Za-z0-9_-]{2,80}$/, { message: 'Usa una referencia anónima sin espacios.' })
  sourceReference?: string | null;

  @ApiProperty({ example: '2026-03-26' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'assessmentDate debe usar YYYY-MM-DD.' })
  @IsDateString({ strict: true })
  assessmentDate!: string;

  @ApiProperty({ example: 'Control de sedestación observado.' })
  @IsString()
  @Matches(/\S/, { message: 'Registra una observación de seguimiento.' })
  motorObservations!: string;

  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() toneDocumented?: string | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() milestonesDocumented?:
    string | null;
  @ApiPropertyOptional({ nullable: true, description: 'Solo documentado; no se infiere.' })
  @IsOptional()
  @IsString()
  bayleyDocumented?: string | null;
  @ApiPropertyOptional({ nullable: true, description: 'Solo documentado; no se infiere.' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  gmfcsDocumented?: number | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() notes?: string | null;
}
