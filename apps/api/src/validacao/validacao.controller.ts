import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { UsuarioAtual } from '../acesso/usuario-atual.decorator.js';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { texto } from '../cadastros/erros.js';
import { ValidacaoService } from './validacao.service.js';

/** APR-02 e P3: gestor e administrador validam; o profissional não. */
@Perfis('ADMIN', 'GESTOR')
@Controller('validacao')
export class ValidacaoController {
  constructor(private readonly validacao: ValidacaoService) {}

  @Get()
  listar(@UsuarioAtual() usuario: UsuarioSessao) {
    return this.validacao.listar(usuario);
  }

  /** P5 */
  @Get(':id/opcoes')
  opcoes(@UsuarioAtual() usuario: UsuarioSessao, @Param('id') id: string) {
    return this.validacao.opcoes(usuario, id);
  }

  /** APR-01, APR-05, D24 */
  @HttpCode(200)
  @Post('validar')
  validar(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Body() corpo: Record<string, unknown>,
  ) {
    const ids = Array.isArray(corpo?.ids) ? (corpo.ids as string[]) : [];
    return this.validacao.validar(usuario, ids);
  }

  /** APR-03, D40 */
  @HttpCode(200)
  @Post(':id/recusar')
  recusar(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('id') id: string,
    @Body() corpo: Record<string, unknown>,
  ) {
    return this.validacao.recusar(usuario, id, texto(corpo?.motivo));
  }

  /** APR-04 */
  @HttpCode(200)
  @Post(':id/desfazer')
  desfazer(@UsuarioAtual() usuario: UsuarioSessao, @Param('id') id: string) {
    return this.validacao.desfazer(usuario, id);
  }

  /** P9 */
  @HttpCode(200)
  @Post(':id/desfazer-recusa')
  desfazerRecusa(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('id') id: string,
  ) {
    return this.validacao.desfazerRecusa(usuario, id);
  }

  /** P5 */
  @Put(':id')
  ajustar(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('id') id: string,
    @Body() corpo: Record<string, unknown>,
  ) {
    return this.validacao.ajustar(usuario, id, {
      itemOsId: texto(corpo?.itemOsId),
      data: texto(corpo?.data),
      entrada: texto(corpo?.entrada),
      saida: texto(corpo?.saida),
      descricao: texto(corpo?.descricao),
      justificativa: texto(corpo?.justificativa),
    });
  }
}
