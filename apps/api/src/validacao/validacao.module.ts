import { Module } from '@nestjs/common';
import { ValidacaoController } from './validacao.controller.js';
import { ValidacaoService } from './validacao.service.js';

@Module({
  controllers: [ValidacaoController],
  providers: [ValidacaoService],
})
export class ValidacaoModule {}
