import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNumber,
  IsOptional,
  Matches,
  ValidateNested,
} from 'class-validator';

export class MotorDomainResultDto {
  @IsIn(['fine_motor', 'gross_motor']) domain!: 'fine_motor' | 'gross_motor';
  @IsIn(['normal', 'altered', 'undetermined']) category!: 'normal' | 'altered' | 'undetermined';
  @IsOptional() @IsNumber() score?: number | null;
  @IsIn(['raw', 'scaled', 'composite', 'z', 'category_only']) scoreType!: string;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) interpretationRule!: string;
}
/** El resultado proviene de una evaluación, nunca del estimador del sistema. */
export class BayleyResultDto {
  @IsOptional() @IsIn([false]) derivedFromModel?: false;
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) assessorReference?: string;
  @IsIn(['III', 'IV']) instrumentVersion!: 'III' | 'IV';
  @Matches(/^[A-Za-z0-9_-]{2,80}$/) evidenceReference!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2)
  @ArrayUnique((item: MotorDomainResultDto) => item.domain)
  @ValidateNested({ each: true })
  @Type(() => MotorDomainResultDto)
  results!: MotorDomainResultDto[];
}
