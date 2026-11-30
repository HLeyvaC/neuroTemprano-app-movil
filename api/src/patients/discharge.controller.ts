import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentAuth } from '../auth/current-user.decorator';
import { Roles } from '../auth/decorators';
import type { AuthContext } from '../auth/auth.types';
import { ConfirmResearchUseDto } from '../research-inference/dto/research-prediction.dto';
import { DischargeService } from './discharge.service';
import { DemoExportDto, FreezeDischargeDto, ReviewDischargeDto } from './dto/discharge.dto';

@Controller()
export class DischargeController {
  constructor(private readonly service: DischargeService) {}
  @Get('patients/:id/discharge-snapshot')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() auth: AuthContext) {
    return this.service.get(id, auth);
  }
  @Post('patients/:id/discharge-snapshot')
  freeze(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FreezeDischargeDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.freeze(id, dto, auth);
  }
  @Post('patients/:id/research-predictions')
  @Header('Cache-Control', 'no-store')
  predict(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _confirmation: ConfirmResearchUseDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.predict(id, auth);
  }
  @Get('patients/:id/research-predictions')
  @Header('Cache-Control', 'no-store')
  predictions(@Param('id', ParseUUIDPipe) id: string, @CurrentAuth() auth: AuthContext) {
    return this.service.predictions(id, auth);
  }
  @Post('patients/:id/discharge-review')
  @Roles('admin')
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewDischargeDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.service.review(id, dto, auth);
  }
  @Post('research/discharge-export')
  @Roles('admin')
  @Header('Content-Type', 'application/x-ndjson; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="nt-discharge-v0.1.jsonl"')
  export(@Body() dto: DemoExportDto, @CurrentAuth() auth: AuthContext) {
    return this.service.exportJsonl(dto, auth);
  }
}
