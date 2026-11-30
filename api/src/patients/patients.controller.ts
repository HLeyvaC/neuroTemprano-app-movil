import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateMotorAssessmentDto } from './dto/create-motor-assessment.dto';
import { CreatePatientDto } from './dto/create-patient.dto';
import { ListPatientsQueryDto } from './dto/list-patients.query.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { PatientsService } from './patients.service';
import { CurrentAuth } from '../auth/current-user.decorator';
import type { AuthContext } from '../auth/auth.types';

@ApiTags('patients')
@Controller('patients')
export class PatientsController {
  constructor(private readonly service: PatientsService) {}
  @Get('overview')
  @ApiOperation({ summary: 'Resumen de los registros accesibles en la base de datos.' })
  overview(@CurrentAuth() auth: AuthContext) {
    return this.service.overview(auth);
  }
  @Get('activity')
  @ApiOperation({ summary: 'Historial paginado de los pacientes accesibles.' })
  activity(@Query() query: ListPatientsQueryDto, @CurrentAuth() auth: AuthContext) {
    return this.service.activity(query, auth);
  }
  @Get() @ApiOperation({ summary: 'Lista pacientes permitidos para el doctor actual.' }) list(
    @Query() query: ListPatientsQueryDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.list(query, auth);
  }
  @Post() @ApiOperation({ summary: 'Registra un paciente anonimizado.' }) create(
    @Body() dto: CreatePatientDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.create(dto, auth);
  }
  @Patch(':id') @ApiOperation({ summary: 'Actualiza un paciente permitido.' }) update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePatientDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.update(id, dto, auth);
  }
  @Get(':id') @ApiOperation({ summary: 'Consulta paciente e historial motor.' }) detail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.detail(id, auth);
  }
  @Post(':id/risk-estimates')
  @ApiOperation({ summary: 'Calcula una estimación SIM-1.0 de demostración.' })
  estimateRisk(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() auth: AuthContext) {
    return this.service.estimateRisk(id, auth);
  }
  @Get(':id/risk-estimates')
  @ApiOperation({ summary: 'Consulta estimaciones históricas.' })
  riskHistory(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() auth: AuthContext) {
    return this.service.riskHistory(id, auth);
  }
  @Post(':id/motor-assessments')
  @ApiOperation({ summary: 'Registra una valoración motora documentada.' })
  createAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateMotorAssessmentDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.createAssessment(id, dto, auth);
  }
}
