import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditService } from './audit.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuditEvent } from './entities/audit-event.entity';
import { Doctor } from './entities/doctor.entity';
import { AuthSession } from './entities/session.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Doctor, AuthSession, AuditEvent])],
  controllers: [AuthController],
  providers: [AuthService, AuditService],
  exports: [AuthService, AuditService],
})
export class AuthModule {}
