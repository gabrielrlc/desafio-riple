import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AcessoModule } from './acesso/acesso.module.js';
import { CadastrosModule } from './cadastros/cadastros.module.js';
import { OsModule } from './os/os.module.js';
import { ApontamentoModule } from './apontamento/apontamento.module.js';
import { FaturamentoModule } from './faturamento/faturamento.module.js';
import { PeriodosModule } from './periodos/periodos.module.js';
import { ValidacaoModule } from './validacao/validacao.module.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AcessoModule,
    CadastrosModule,
    OsModule,
    ApontamentoModule,
    ValidacaoModule,
    PeriodosModule,
    FaturamentoModule,
    HealthModule,
  ],
})
export class AppModule {}
