import { Module } from '@nestjs/common';
import { ContratosController } from './contratos.controller.js';
import { FornecedoresController } from './fornecedores.controller.js';
import { PessoasController } from './pessoas.controller.js';
import { UnidadesController } from './unidades.controller.js';

@Module({
  controllers: [
    FornecedoresController,
    ContratosController,
    PessoasController,
    UnidadesController,
  ],
})
export class CadastrosModule {}
