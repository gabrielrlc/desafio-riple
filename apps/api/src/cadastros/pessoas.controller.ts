import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import type { CodigoPerfil } from '../acesso/regras/acesso.js';
import { gerarHashSenha } from '../acesso/senha.js';
import { UsuarioAtual } from '../acesso/usuario-atual.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recusarSeHouver, seDuplicado, texto, textoOuNulo } from './erros.js';
import { soDigitos } from './regras/documentos.js';
import {
  motivoParaNaoEditarPessoa,
  motivoParaNaoMudarSituacao,
  validarEdicaoPessoa,
  validarPessoa,
} from './regras/pessoa.js';

const SELECAO = {
  id: true,
  nome: true,
  email: true,
  cpf: true,
  perfis: true,
  ativo: true,
  unidade: { select: { id: true, nome: true, sigla: true } },
  fornecedor: { select: { id: true, razaoSocial: true } },
} as const;

@Controller('pessoas')
export class PessoasController {
  constructor(private readonly prisma: PrismaService) {}

  @Perfis('ADMIN', 'GESTOR')
  @Get()
  listar() {
    return this.prisma.pessoa.findMany({
      select: SELECAO,
      orderBy: { nome: 'asc' },
    });
  }

  /** CAD-01, AC-10 */
  @Perfis('ADMIN')
  @Post()
  async criar(@Body() corpo: Record<string, unknown>) {
    const nova = {
      nome: texto(corpo?.nome).trim(),
      email: texto(corpo?.email).trim().toLowerCase(),
      cpf: soDigitos(texto(corpo?.cpf)),
      senha: texto(corpo?.senha),
      perfis: (Array.isArray(corpo?.perfis)
        ? [...new Set(corpo.perfis)]
        : []) as CodigoPerfil[],
      unidadeId: textoOuNulo(corpo?.unidadeId),
      fornecedorId: textoOuNulo(corpo?.fornecedorId),
    };
    const erros = validarPessoa(nova);
    erros.push(...(await this.errosDeVinculo(nova)));
    recusarSeHouver(erros);

    const { senha, ...dados } = nova;
    try {
      return await this.prisma.pessoa.create({
        data: { ...dados, senhaHash: await gerarHashSenha(senha) },
        select: SELECAO,
      });
    } catch (e) {
      seDuplicado(e, 'Já existe pessoa com este e-mail ou CPF.');
    }
  }

  /** C1, AC-04: edita nome, e-mail, perfis, unidade e fornecedor. */
  @Perfis('ADMIN')
  @Put(':id')
  async editar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() corpo: Record<string, unknown>,
    @UsuarioAtual() usuario: { id: string },
  ) {
    const atual = await this.buscar(id);
    const perfis = (
      Array.isArray(corpo?.perfis) ? [...new Set(corpo.perfis)] : []
    ) as CodigoPerfil[];
    const editada = {
      nome: texto(corpo?.nome).trim(),
      email: texto(corpo?.email).trim().toLowerCase(),
      perfis,
      // Sem o perfil, o vínculo sai junto.
      unidadeId: perfis.includes('GESTOR')
        ? textoOuNulo(corpo?.unidadeId)
        : null,
      fornecedorId: perfis.includes('ATE')
        ? textoOuNulo(corpo?.fornecedorId)
        : null,
    };
    const erros = validarEdicaoPessoa(editada);
    const trocouFornecedor = editada.fornecedorId !== atual.fornecedorId;
    erros.push(
      ...(await this.errosDeVinculo({
        unidadeId: editada.unidadeId,
        fornecedorId: trocouFornecedor ? editada.fornecedorId : null,
      })),
    );
    recusarSeHouver(erros);

    const alocacoes = await this.prisma.alocacao.count({
      where: {
        pessoaId: id,
        itemOs: { ordemServico: { status: { not: 'ENCERRADA' } } },
      },
    });
    const motivo = motivoParaNaoEditarPessoa({
      nome: atual.nome,
      propria: usuario.id === id,
      perfisAntes: atual.perfis,
      perfisDepois: editada.perfis,
      fornecedorAntes: atual.fornecedorId,
      fornecedorDepois: editada.fornecedorId,
      alocadaEmOsAberta: alocacoes > 0,
    });
    recusarSeHouver(motivo ? [motivo] : []);

    try {
      return await this.prisma.pessoa.update({
        where: { id },
        data: editada,
        select: SELECAO,
      });
    } catch (e) {
      seDuplicado(e, 'Já existe pessoa com este e-mail ou CPF.');
    }
  }

  /** C1, AC-04: inativa ou reativa. Pessoa não se apaga: o histórico fica. */
  @Perfis('ADMIN')
  @Patch(':id/situacao')
  async mudarSituacao(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() corpo: Record<string, unknown>,
    @UsuarioAtual() usuario: { id: string },
  ) {
    await this.buscar(id);
    if (typeof corpo?.ativo !== 'boolean')
      recusarSeHouver(['Informe se a pessoa fica ativa ou inativa.']);
    const ativo = corpo.ativo as boolean;
    const motivo = motivoParaNaoMudarSituacao(usuario.id === id, ativo);
    recusarSeHouver(motivo ? [motivo] : []);
    return this.prisma.pessoa.update({
      where: { id },
      data: { ativo },
      select: SELECAO,
    });
  }

  private async buscar(id: string) {
    const pessoa = await this.prisma.pessoa.findUnique({ where: { id } });
    if (!pessoa) throw new NotFoundException('Pessoa não encontrada.');
    return pessoa;
  }

  /** A unidade precisa existir; o fornecedor, existir e estar ativo. */
  private async errosDeVinculo(v: {
    unidadeId: string | null;
    fornecedorId: string | null;
  }): Promise<string[]> {
    const erros: string[] = [];
    if (
      v.unidadeId &&
      !(await this.prisma.unidade
        .findUnique({ where: { id: v.unidadeId } })
        .catch(() => null))
    ) {
      erros.push('Unidade não encontrada.');
    }
    if (v.fornecedorId) {
      const f = await this.prisma.fornecedor
        .findUnique({ where: { id: v.fornecedorId } })
        .catch(() => null);
      if (!f) erros.push('Fornecedor não encontrado.');
      else if (!f.ativo) erros.push('O fornecedor precisa estar ativo.');
    }
    return erros;
  }
}
