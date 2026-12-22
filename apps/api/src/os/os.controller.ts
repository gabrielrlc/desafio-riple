import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { UsuarioAtual } from '../acesso/usuario-atual.decorator.js';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { texto, textoOuNulo } from '../cadastros/erros.js';
import { OsService } from './os.service.js';

@Controller('os')
export class OsController {
  constructor(private readonly os: OsService) {}

  @Get()
  listar(@UsuarioAtual() usuario: UsuarioSessao) {
    return this.os.listar(usuario);
  }

  /** OS-01, OS-02, OS-07, OS-08, D14, AC-05 */
  @Perfis('ADMIN', 'GESTOR')
  @Post()
  criar(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Body() corpo: Record<string, unknown>,
  ) {
    const itens = Array.isArray(corpo?.itens)
      ? (corpo.itens as Record<string, unknown>[])
      : [];
    return this.os.criar(usuario, {
      numero: texto(corpo?.numero),
      descricao: texto(corpo?.descricao),
      processoSei: textoOuNulo(corpo?.processoSei)?.trim() ?? null,
      contratoId: texto(corpo?.contratoId),
      unidadeId: texto(corpo?.unidadeId),
      inicio: texto(corpo?.inicio),
      fim: texto(corpo?.fim),
      itens: itens.map((i) => ({
        itemContratoId: texto(i?.itemContratoId),
        quantidadeMinutos: Number(i?.quantidadeMinutos),
        pessoaIds: Array.isArray(i?.pessoaIds)
          ? (i.pessoaIds as unknown[]).map(texto).filter(Boolean)
          : [],
      })),
    });
  }

  /** D15 */
  @Perfis('ADMIN', 'GESTOR')
  @Patch(':id/status')
  mudarStatus(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('id') id: string,
    @Body() corpo: Record<string, unknown>,
  ) {
    return this.os.mudarStatus(usuario, id, texto(corpo?.status));
  }

  /** OS-08, D14 */
  @Perfis('ADMIN', 'GESTOR')
  @Post(':id/itens/:itemId/alocacoes')
  alocar(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() corpo: Record<string, unknown>,
  ) {
    return this.os.alocar(usuario, id, itemId, texto(corpo?.pessoaId));
  }

  /** P4 */
  @Perfis('ADMIN', 'GESTOR')
  @Delete(':id/itens/:itemId/alocacoes/:pessoaId')
  desalocar(
    @UsuarioAtual() usuario: UsuarioSessao,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Param('pessoaId') pessoaId: string,
  ) {
    return this.os.desalocar(usuario, id, itemId, pessoaId);
  }
}
