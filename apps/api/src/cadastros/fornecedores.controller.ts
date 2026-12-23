import { Body, Controller, Get, Post } from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recusarSeHouver, seDuplicado, texto } from './erros.js';
import { cnpjValido, soDigitos } from './regras/documentos.js';
import { emTexto, LIMITE, passaDe } from '../limites.js';

const SELECAO = {
  id: true,
  razaoSocial: true,
  cnpj: true,
  ativo: true,
} as const;

@Controller('fornecedores')
export class FornecedoresController {
  constructor(private readonly prisma: PrismaService) {}

  @Perfis('ADMIN', 'GESTOR')
  @Get()
  listar() {
    return this.prisma.fornecedor.findMany({
      select: SELECAO,
      orderBy: { razaoSocial: 'asc' },
    });
  }

  /** CAD-02 */
  @Perfis('ADMIN')
  @Post()
  async criar(@Body() corpo: Record<string, unknown>) {
    const razaoSocial = texto(corpo?.razaoSocial).trim();
    const cnpj = soDigitos(texto(corpo?.cnpj));
    const erros: string[] = [];
    if (razaoSocial.length < 3)
      erros.push('A razão social precisa ter ao menos 3 letras.');
    if (passaDe(razaoSocial, LIMITE.nome))
      erros.push(
        `A razão social pode ter no máximo ${emTexto(LIMITE.nome)} caracteres.`,
      );
    if (!cnpjValido(cnpj)) erros.push('CNPJ inválido.');
    recusarSeHouver(erros);
    try {
      return await this.prisma.fornecedor.create({
        data: { razaoSocial, cnpj },
        select: SELECAO,
      });
    } catch (e) {
      seDuplicado(e, 'Já existe fornecedor com este CNPJ.');
    }
  }
}
