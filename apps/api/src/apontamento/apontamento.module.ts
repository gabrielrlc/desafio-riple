import { Module } from '@nestjs/common';
import { ApontamentoController } from './apontamento.controller.js';
import { ApontamentoService } from './apontamento.service.js';

@Module({
  controllers: [ApontamentoController],
  providers: [ApontamentoService],
})
export class ApontamentoModule {}
