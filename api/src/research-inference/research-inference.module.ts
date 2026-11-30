import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { ResearchInferenceController } from './research-inference.controller';
import { ResearchInferenceService } from './research-inference.service';
import { StandaloneResearchService } from './standalone-research.service';

@Module({
  imports: [ConfigModule, AuthModule],
  controllers: [ResearchInferenceController],
  providers: [ResearchInferenceService, StandaloneResearchService],
  exports: [ResearchInferenceService],
})
export class ResearchInferenceModule {}
