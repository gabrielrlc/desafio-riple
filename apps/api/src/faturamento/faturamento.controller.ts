import { Controller, Get, Param } from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { UsuarioAtual } from '../acesso/usuario-atual.decorator.js';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { FaturamentoService } from './faturamento.service.js';

/** APR-02 e P3: gestor e administrador veem o faturamento; o profissional não. */
@Perfis('ADMIN', 'GESTOR')
@Controller('faturamento')
export class FaturamentoController {
  constructor(private readonly faturamento: FaturamentoService) {}

  @Get('periodos')
  periodos() {
    return this.faturamento.periodos();
  }

  /** FAT-01, FAT-02, FAT-04 */
  @Get(':periodoId')
  doPeriodo(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('periodoId') id: string,
  ) {
    return this.faturamento.doPeriodo(usuario, id);
  }
}
