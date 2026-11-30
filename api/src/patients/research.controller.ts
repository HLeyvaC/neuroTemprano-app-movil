import { Body, Controller, Get, GoneException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentAuth } from '../auth/current-user.decorator';
import { Roles } from '../auth/decorators';
import type { AuthContext } from '../auth/auth.types';
import { ResearchService } from './research.service';
import {
  ResearchAuthorizationDto,
  ResearchProtocolDto,
  ValidateAssessmentDto,
} from './dto/research.dto';

@Controller()
export class ResearchController {
  constructor(private readonly service: ResearchService) {}
  @Get('patients/:id/research-authorizations')
  authorizations(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() auth: AuthContext) {
    return this.service.authorizations(id, auth);
  }
  @Post('patients/:id/research-authorizations')
  @Roles('admin')
  authorize(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResearchAuthorizationDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.authorize(id, dto, auth);
  }
  @Post('patients/:id/motor-assessments/:assessmentId/validate')
  validate(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Body() confirmation: ValidateAssessmentDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    // Las dos confirmaciones deben ser true y pasan por ValidationPipe antes de esta llamada.
    void confirmation;
    return this.service.validate(id, assessmentId, auth);
  }
  @Post('research/preview')
  preview(@Body() dto: ResearchProtocolDto, @CurrentAuth() auth: AuthContext) {
    return this.service.preview(dto, auth);
  }
  @Post('research/datasets')
  @Roles('admin')
  create(@Body() dto: ResearchProtocolDto, @CurrentAuth() auth: AuthContext) {
    void dto;
    void auth;
    throw new GoneException(
      'Formato anterior retirado. Usa research/discharge-export (JSONL nt-discharge-v0.1).',
    );
  }
  @Get('research/datasets')
  @Roles('admin')
  list(@CurrentAuth() auth: AuthContext) {
    return this.service.listDatasets(auth);
  }
  @Get('research/datasets/:id/export')
  @Roles('admin')
  export(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() auth: AuthContext) {
    void id;
    void auth;
    throw new GoneException(
      'Exportación anterior retirada. Usa research/discharge-export; los datasets históricos se conservan.',
    );
  }
}
