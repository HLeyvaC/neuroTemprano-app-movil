import { Body, Controller, Get, Header, HttpCode, Post, ValidationPipe } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-user.decorator';
import { ResearchPredictionDto } from './dto/research-prediction.dto';
import { StandaloneResearchService } from './standalone-research.service';

@ApiTags('research')
@Controller('research/predictions')
export class ResearchInferenceController {
  // Explicit route validation keeps Python-compatible 422 responses without changing
  // the global 400 behavior of existing patient/authentication endpoints.
  private readonly validation = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    errorHttpStatusCode: 422,
  });
  constructor(private readonly service: StandaloneResearchService) {}

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBody({ type: ResearchPredictionDto })
  @ApiOperation({
    summary: 'Consulta experimental independiente con historial del usuario.',
  })
  async predict(@Body() body: unknown, @CurrentAuth() auth: AuthContext) {
    const dto: ResearchPredictionDto = await this.validation.transform(body, {
      type: 'body',
      metatype: ResearchPredictionDto,
    });
    return this.service.predict(dto, auth);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Historial de consultas independientes del usuario autenticado.' })
  history(@CurrentAuth() auth: AuthContext) {
    return this.service.history(auth);
  }
}
