import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { UsuarioAtual } from '../acesso/usuario-atual.decorator.js';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { texto } from '../cadastros/erros.js';
import {
  ApontamentoService,
  type ApontamentoPedido,
} from './apontamento.service.js';

const pedido = (corpo: Record<string, unknown>): ApontamentoPedido => ({
  itemOsId: texto(corpo?.itemOsId),
  data: texto(corpo?.data),
  entrada: texto(corpo?.entrada),
  saida: texto(corpo?.saida),
  descricao: texto(corpo?.descricao),
});

@Perfis('ATE')
@Controller('apontamentos')
export class ApontamentoController {
  constructor(private readonly apontamentos: ApontamentoService) {}

  /** OS-08, AP-04, SAL-03 */
  @Get('opcoes')
  opcoes(@UsuarioAtual() usuario: UsuarioSessao) {
    return this.apontamentos.opcoes(usuario);
  }

  @Get()
  listar(@UsuarioAtual() usuario: UsuarioSessao) {
    return this.apontamentos.listar(usuario);
  }

  /** AP-01, AP-03, AP-04, AP-05, AP-08, AP-09, D9, D18, D24 */
  @Post()
  criar(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Body() corpo: Record<string, unknown>,
  ) {
    return this.apontamentos.criar(usuario, pedido(corpo));
  }

  /** D10 */
  @Put(':id')
  corrigir(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('id') id: string,
    @Body() corpo: Record<string, unknown>,
  ) {
    return this.apontamentos.corrigir(usuario, id, pedido(corpo));
  }
}
