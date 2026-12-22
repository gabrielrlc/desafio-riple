import { Body, Controller, Get, Post } from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import type { CodigoPerfil } from '../acesso/regras/acesso.js';
import { gerarHashSenha } from '../acesso/senha.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recusarSeHouver, seDuplicado, texto, textoOuNulo } from './erros.js';
import { soDigitos } from './regras/documentos.js';
import { validarPessoa } from './regras/pessoa.js';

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
    if (
      nova.unidadeId &&
      !(await this.prisma.unidade
        .findUnique({ where: { id: nova.unidadeId } })
        .catch(() => null))
    ) {
      erros.push('Unidade não encontrada.');
    }
    if (nova.fornecedorId) {
      const f = await this.prisma.fornecedor
        .findUnique({ where: { id: nova.fornecedorId } })
        .catch(() => null);
      if (!f) erros.push('Fornecedor não encontrado.');
      else if (!f.ativo) erros.push('O fornecedor precisa estar ativo.');
    }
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
}
