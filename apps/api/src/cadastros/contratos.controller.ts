import { Body, Controller, Get, Post } from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recusarSeHouver, seDuplicado, texto } from './erros.js';
import {
  percentualEfetivo,
  totaisDoContrato,
  validarContrato,
} from './regras/contrato.js';

const INCLUIR = {
  fornecedor: { select: { id: true, razaoSocial: true } },
  itens: {
    where: { ehGrupo: false },
    orderBy: { descricao: 'asc' },
    include: { itensOs: { select: { quantidadeMinutos: true } } },
  },
} as const;

const dataIso = (d: Date) => d.toISOString().slice(0, 10);

@Controller('contratos')
export class ContratosController {
  constructor(private readonly prisma: PrismaService) {}

  @Perfis('ADMIN', 'GESTOR')
  @Get()
  async listar() {
    const contratos = await this.prisma.contrato.findMany({
      include: INCLUIR,
      orderBy: { numero: 'asc' },
    });
    return contratos.map(paraResposta);
  }

  /** CAD-04, CAD-05, CAD-08, D28 */
  @Perfis('ADMIN')
  @Post()
  async criar(@Body() corpo: Record<string, unknown>) {
    const fornecedorId = texto(corpo?.fornecedorId);
    const fornecedor = fornecedorId
      ? await this.prisma.fornecedor
          .findUnique({ where: { id: fornecedorId } })
          .catch(() => null)
      : null;
    const percentual = corpo?.percentualHoraExtra;
    const itensBrutos = Array.isArray(corpo?.itens)
      ? (corpo.itens as Record<string, unknown>[])
      : [];
    const novo = {
      numero: texto(corpo?.numero).trim(),
      objeto: texto(corpo?.objeto).trim(),
      inicio: texto(corpo?.inicio),
      fim: texto(corpo?.fim),
      percentualHoraExtra:
        percentual === null || percentual === undefined || percentual === ''
          ? null
          : Number(percentual),
      fornecedorAtivo: fornecedor?.ativo ?? false,
      itens: itensBrutos.map((i) => ({
        descricao: texto(i?.descricao).trim(),
        quantidadeMinutos: Number(i?.quantidadeMinutos),
        valorHora:
          typeof i?.valorHora === 'number'
            ? String(i.valorHora)
            : texto(i?.valorHora),
      })),
    };
    recusarSeHouver(validarContrato(novo));

    try {
      const criado = await this.prisma.contrato.create({
        data: {
          numero: novo.numero,
          objeto: novo.objeto,
          fornecedorId,
          inicio: new Date(`${novo.inicio}T00:00:00Z`),
          fim: new Date(`${novo.fim}T00:00:00Z`),
          percentualHoraExtra: novo.percentualHoraExtra,
          itens: {
            create: novo.itens.map((i) => ({
              descricao: i.descricao,
              quantidadeMinutos: i.quantidadeMinutos,
              valorHora: i.valorHora.replace(',', '.'),
            })),
          },
        },
        include: INCLUIR,
      });
      return paraResposta(criado);
    } catch (e) {
      seDuplicado(e, 'Já existe contrato com este número.');
    }
  }
}

type ContratoComItens = Awaited<
  ReturnType<PrismaService['contrato']['findFirstOrThrow']>
> & {
  fornecedor: { id: string; razaoSocial: string };
  itens: {
    id: string;
    descricao: string;
    quantidadeMinutos: number | null;
    valorHora: { toFixed(n: number): string } | null;
    itensOs: { quantidadeMinutos: number }[];
  }[];
};

function paraResposta(c: ContratoComItens) {
  const itens = c.itens.map((i) => {
    const quantidadeMinutos = i.quantidadeMinutos ?? 0;
    const reservadoMinutos = i.itensOs.reduce(
      (s, x) => s + x.quantidadeMinutos,
      0,
    );
    return {
      id: i.id,
      descricao: i.descricao,
      quantidadeMinutos,
      valorHora: i.valorHora?.toFixed(2) ?? '0.00',
      reservadoMinutos,
      disponivelMinutos: quantidadeMinutos - reservadoMinutos,
    };
  });
  return {
    id: c.id,
    numero: c.numero,
    objeto: c.objeto,
    fornecedor: c.fornecedor,
    inicio: dataIso(c.inicio),
    fim: dataIso(c.fim),
    percentualHoraExtra: c.percentualHoraExtra,
    percentualEfetivo: percentualEfetivo(c.percentualHoraExtra),
    ativo: c.ativo,
    ...totaisDoContrato(itens),
    itens,
  };
}
