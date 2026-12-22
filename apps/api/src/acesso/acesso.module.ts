import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AcessoController } from './acesso.controller.js';
import { AcessoService } from './acesso.service.js';
import { SessaoGuard } from './sessao.guard.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) {
          throw new Error(
            'JWT_SECRET não definido. Copie a linha JWT_SECRET de apps/api/.env.example para apps/api/.env.',
          );
        }
        return { secret, signOptions: { expiresIn: '8h' } };
      },
    }),
  ],
  controllers: [AcessoController],
  providers: [AcessoService, { provide: APP_GUARD, useClass: SessaoGuard }],
  exports: [AcessoService],
})
export class AcessoModule {}
