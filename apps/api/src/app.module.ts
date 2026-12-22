import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AcessoModule } from './acesso/acesso.module.js';
import { CadastrosModule } from './cadastros/cadastros.module.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AcessoModule,
    CadastrosModule,
    HealthModule,
  ],
})
export class AppModule {}
