import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { percentualEfetivo } from '../cadastros/regras/contrato.js';
import type { Prisma } from '../generated/prisma/client.js';
import { saldoDoItem } from '../os/regras/saldo.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { podeCorrigir, verificarApontamento } from './regras/apontamento.js';
import { calcularMinutos, paraMinutos } from './regras/calculo.js';

export interface ApontamentoPedido {
  itemOsId: string;
  data: string;
  entrada: string;
  saida: string;
  descricao: string;
}

const CONSUMO = {
  status: true,
  minutosRegulares: true,
  minutosBanco: true,
  minutosExtra: true,
  minutosFaturaveis: true,
} satisfies Prisma.ApontamentoSelect;

const INCLUIR = {
  itemOs: {
    select: {
      id: true,
      itemContrato: { select: { descricao: true } },
      ordemServico: { select: { id: true, numero: true } },
    },
  },
} satisfies Prisma.ApontamentoInclude;

type ApontamentoCompleto = Prisma.ApontamentoGetPayload<{
  include: typeof INCLUIR;
}>;

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const dataIso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00Z`);
const nenhum = () => null;

/** Data de hoje no fuso do projeto (AP-03). */
export function hojeEmSaoPaulo(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
  }).format(agora);
}

const hhmm = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

@Injectable()
export class ApontamentoService {
  constructor(private readonly prisma: PrismaService) {}

  /** OS-08 e AP-04: perfis em que a pessoa está alocada, em OS ativas, com o saldo. */
  async opcoes(usuario: UsuarioSessao) {
    const itens = await this.prisma.itemOS.findMany({
      where: {
        alocacoes: { some: { pessoaId: usuario.id } },
        ordemServico: { status: 'ATIVA' },
      },
      orderBy: [
        { ordemServico: { numero: 'asc' } },
        { itemContrato: { descricao: 'asc' } },
      ],
      include: {
        itemContrato: { select: { descricao: true } },
        ordemServico: {
          select: {
            id: true,
            numero: true,
            inicio: true,
            fim: true,
            contrato: { select: { percentualHoraExtra: true } },
          },
        },
        apontamentos: { select: CONSUMO },
      },
    });
    return itens.map((i) => {
      const percentual = percentualEfetivo(
        i.ordemServico.contrato.percentualHoraExtra,
      );
      return {
        itemOsId: i.id,
        os: { id: i.ordemServico.id, numero: i.ordemServico.numero },
        perfil: i.itemContrato.descricao,
        inicio: dataIso(i.ordemServico.inicio),
        fim: dataIso(i.ordemServico.fim),
        percentualExtra: percentual,
        saldoMinutos: saldoDoItem(
          i.quantidadeMinutos,
          i.apontamentos,
          percentual,
        ).saldoMinutos,
      };
    });
  }

  async listar(usuario: UsuarioSessao) {
    const lista = await this.prisma.apontamento.findMany({
      where: { pessoaId: usuario.id },
      include: INCLUIR,
      orderBy: [{ data: 'desc' }, { entradaMinuto: 'desc' }],
    });
    return lista.map(paraResposta);
  }

  async criar(usuario: UsuarioSessao, pedido: ApontamentoPedido) {
    return this.gravar(usuario, pedido, null);
  }

  /** D10: o profissional corrige e reenvia o próprio apontamento devolvido. */
  async corrigir(
    usuario: UsuarioSessao,
    id: string,
    pedido: ApontamentoPedido,
  ) {
    const atual = await this.prisma.apontamento
      .findUnique({ where: { id } })
      .catch(nenhum);
    if (!atual || atual.pessoaId !== usuario.id) {
      throw new NotFoundException('Apontamento não encontrado.');
    }
    if (!podeCorrigir(atual.status)) {
      throw new BadRequestException(
        'Só o apontamento devolvido pela gestão pode ser corrigido.',
      );
    }
    return this.gravar(usuario, pedido, id);
  }

  private async gravar(
    usuario: UsuarioSessao,
    pedido: ApontamentoPedido,
    corrigindoId: string | null,
  ) {
    const entradaMinuto = paraMinutos(pedido.entrada);
    const saidaMinuto = paraMinutos(pedido.saida);
    if (
      !DATA.test(pedido.data) ||
      Number.isNaN(dataBanco(pedido.data).getTime())
    ) {
      throw new BadRequestException('Informe a data.');
    }
    if (entradaMinuto === null || saidaMinuto === null) {
      throw new BadRequestException('Informe a entrada e a saída.');
    }

    const item = pedido.itemOsId
      ? await this.prisma.itemOS
          .findFirst({
            where: {
              id: pedido.itemOsId,
              alocacoes: { some: { pessoaId: usuario.id } },
            },
            include: {
              ordemServico: {
                select: {
                  id: true,
                  status: true,
                  inicio: true,
                  fim: true,
                  contrato: { select: { percentualHoraExtra: true } },
                },
              },
            },
          })
          .catch(nenhum)
      : null;
    if (!item) {
      throw new BadRequestException(
        'Você não está alocado neste perfil da OS.',
      );
    }
    const os = item.ordemServico;
    const percentual = percentualEfetivo(os.contrato.percentualHoraExtra);
    const data = dataBanco(pedido.data);
    const calculo = calcularMinutos(entradaMinuto, saidaMinuto);

    const salvo = await this.prisma.$transaction(async (tx) => {
      // D18: trava o perfil da OS para dois envios não passarem juntos do saldo.
      await tx.$queryRaw`SELECT id FROM itens_os WHERE id = ${item.id}::uuid FOR UPDATE`;

      const [periodo, outros, consumo] = await Promise.all([
        this.situacaoDoPeriodo(tx, os.id, data),
        tx.apontamento.findMany({
          where: {
            pessoaId: usuario.id,
            data,
            status: { not: 'REJEITADO' },
            ...(corrigindoId ? { id: { not: corrigindoId } } : {}),
          },
          select: {
            entradaMinuto: true,
            saidaMinuto: true,
            minutosTrabalhados: true,
          },
        }),
        tx.apontamento.findMany({
          where: {
            itemOsId: item.id,
            ...(corrigindoId ? { id: { not: corrigindoId } } : {}),
          },
          select: CONSUMO,
        }),
      ]);

      const erro = verificarApontamento({
        hoje: hojeEmSaoPaulo(),
        data: pedido.data,
        entradaMinuto,
        saidaMinuto,
        descricao: pedido.descricao,
        os: {
          status: os.status,
          inicio: dataIso(os.inicio),
          fim: dataIso(os.fim),
        },
        periodo,
        outrosDoDia: outros,
        saldoMinutos: saldoDoItem(item.quantidadeMinutos, consumo, percentual)
          .saldoMinutos,
        percentualExtra: percentual,
      });
      if (erro || !calculo) {
        throw new BadRequestException(
          erro ?? 'A saída precisa ser depois da entrada.',
        );
      }

      // D24: grava as horas reais e a divisão sugerida, sem multiplicar a extra.
      const dados = {
        itemOsId: item.id,
        data,
        entradaMinuto,
        saidaMinuto,
        descricao: pedido.descricao.trim(),
        minutosAlmoco: calculo.almoco,
        minutosTrabalhados: calculo.trabalhados,
        minutosRegulares: calculo.regulares,
        minutosBanco: calculo.banco,
        minutosExtra: calculo.extra,
        status: 'ENVIADO' as const,
        motivoRejeicao: null,
        percentualExtra: null,
        minutosFaturaveis: null,
        avaliadoPorId: null,
        avaliadoEm: null,
      };
      return corrigindoId
        ? tx.apontamento.update({
            where: { id: corrigindoId },
            data: dados,
            include: INCLUIR,
          })
        : tx.apontamento.create({
            data: { ...dados, pessoaId: usuario.id },
            include: INCLUIR,
          });
    });
    return paraResposta(salvo);
  }

  /** AP-05: ciclo que contém a data e, se já existir, o período dessa OS. */
  private async situacaoDoPeriodo(
    tx: Prisma.TransactionClient,
    osId: string,
    data: Date,
  ): Promise<'SEM_PERIODO' | 'ABERTO' | 'FECHADO'> {
    const ciclo = await tx.periodoMensal.findFirst({
      where: { inicio: { lte: data }, fim: { gte: data } },
      select: {
        periodos: { where: { ordemServicoId: osId }, select: { status: true } },
      },
    });
    if (!ciclo) return 'SEM_PERIODO';
    return ciclo.periodos[0]?.status === 'FECHADO' ? 'FECHADO' : 'ABERTO';
  }
}

function paraResposta(a: ApontamentoCompleto) {
  return {
    id: a.id,
    data: dataIso(a.data),
    itemOsId: a.itemOs.id,
    os: a.itemOs.ordemServico,
    perfil: a.itemOs.itemContrato.descricao,
    entrada: hhmm(a.entradaMinuto),
    saida: hhmm(a.saidaMinuto),
    descricao: a.descricao,
    status: a.status,
    motivoRejeicao: a.motivoRejeicao,
    minutosAlmoco: a.minutosAlmoco,
    minutosTrabalhados: a.minutosTrabalhados,
    minutosRegulares: a.minutosRegulares,
    minutosBanco: a.minutosBanco,
    minutosExtra: a.minutosExtra,
    minutosFaturaveis: a.minutosFaturaveis,
  };
}
