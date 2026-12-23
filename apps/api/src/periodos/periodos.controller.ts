import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { UsuarioAtual } from '../acesso/usuario-atual.decorator.js';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { texto } from '../cadastros/erros.js';
import { PeriodosService } from './periodos.service.js';

/** P6: períodos são só do administrador (criar, fechar e reabrir). */
@Perfis('ADMIN')
@Controller('periodos')
export class PeriodosController {
  constructor(private readonly periodos: PeriodosService) {}

  @Get()
  listar() {
    return this.periodos.listar();
  }

  /** PER-01 */
  @Post()
  criar(@Body() corpo: Record<string, unknown>) {
    return this.periodos.criar({
      nome: texto(corpo?.nome),
      inicio: texto(corpo?.inicio),
      fim: texto(corpo?.fim),
    });
  }

  /** PER-05, D11, PER-08 */
  @HttpCode(200)
  @Post(':id/fechar')
  fechar(@UsuarioAtual() usuario: UsuarioSessao, @Param('id') id: string) {
    return this.periodos.fechar(usuario, id);
  }

  /** PER-12 */
  @HttpCode(200)
  @Post(':id/reabrir')
  reabrir(@Param('id') id: string) {
    return this.periodos.reabrir(id);
  }
}
