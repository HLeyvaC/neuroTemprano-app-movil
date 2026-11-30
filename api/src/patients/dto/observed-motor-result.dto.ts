import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** Resultado transcrito de un instrumento, conservado en la escala de la fuente. */
export class ObservedMotorResultDto {
  @ApiProperty({ example: 'Bayley' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  instrument!: string;

  @ApiPropertyOptional({ example: 'IV', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(80)
  instrumentEdition?: string | null;

  @ApiProperty({ example: 'Motor grueso' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  domain!: string;

  @ApiProperty({ example: '0' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  result!: string;

  @ApiPropertyOptional({ example: 'Puntaje bruto', nullable: true })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  unitOrScale?: string | null;
}
