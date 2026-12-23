import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UsuarioSessao } from '../acesso/usuario.js';
import {
  CONSUMO,
  DATA,
  INCLUIR,
  dataBanco,
  dataIso,
  hojeEmSaoPaulo,
  paraResposta,
  situacaoDoPeriodo,
} from '../apontamento/apontamento.service.js';
import { verificarApontamento } from '../apontamento/regras/apontamento.js';
import { calcularMinutos, paraMinutos } from '../apontamento/regras/calculo.js';
import { percentualEfetivo } from '../cadastros/regras/contrato.js';
import type { Prisma } from '../generated/prisma/client.js';
import { unidadeNaArvore } from '../os/regras/os.js';
import { osVisiveisPara } from '../os/visibilidade.js';
import { previsaoMinutos, saldoDoItem } from '../os/regras/saldo.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { travarApontamentos, travarCiclosDasDatas } from '../prisma/travas.js';
import {
  horasAFaturar,
  motivoParaNaoAjustar,
  motivoParaNaoDesfazer,
  motivoParaNaoDesfazerRecusa,
  motivoParaNaoRecusar,
  motivoParaNaoValidar,
} from './regras/validacao.js';

export interface AjustePedido {
  itemOsId: string;
  data: string;
  entrada: string;
  saida: string;
  descricao: string;
  justificativa: string;
}

const DA_OS = {
  select: {
    id: true,
    numero: true,
    status: true,
    inicio: true,
    fim: true,
    unidadeId: true,
    contrato: { select: { percentualHoraExtra: true } },
  },
} as const;

const LISTA = {
  pessoa: { select: { id: true, nome: true } },
  avaliadoPor: { select: { id: true, nome: true } },
  itemOs: {
    select: {
      id: true,
      itemContrato: { select: { descricao: true } },
      ordemServico: DA_OS,
    },
  },
} satisfies Prisma.ApontamentoInclude;

type ApontamentoDaLista = Prisma.ApontamentoGetPayload<{
  include: typeof LISTA;
}>;

const nenhum = () => null;
type Tx = Prisma.TransactionClient;

@Injectable()
export class ValidacaoService {
  constructor(private readonly prisma: PrismaService) {}

  /** APR-02, P7 e P8: as três abas, de todos os períodos, das OS que a pessoa gerencia. */
  async listar(usuario: UsuarioSessao) {
    const os = await this.osVisiveis(usuario);
    const [lista, ciclos] = await Promise.all([
      this.prisma.apontamento.findMany({
        where: { itemOs: { ordemServico: os } },
        include: LISTA,
        orderBy: [{ data: 'asc' }, { entradaMinuto: 'asc' }],
      }),
      this.prisma.periodoMensal.findMany({
        select: {
          id: true,
          nome: true,
          inicio: true,
          fim: true,
          status: true,
          periodos: {
            where: { status: 'FECHADO' },
            select: { ordemServicoId: true },
          },
        },
      }),
    ]);
    const itens = lista.map((a) => paraLinha(a, ciclos));
    const recentes = (status: string) =>
      itens.filter((a) => a.status === status).reverse();
    return {
      pendentes: itens.filter((a) => a.status === 'ENVIADO'),
      validados: recentes('VALIDADO'),
      recusados: recentes('REJEITADO'),
    };
  }

  /** P5: perfis em que o dono do apontamento pode estar, mais o atual. */
  async opcoes(usuario: UsuarioSessao, id: string) {
    const a = await this.buscar(this.prisma, id);
    await this.exigirGestao(usuario, a.itemOs.ordemServico.unidadeId);
    const itens = await this.prisma.itemOS.findMany({
      where: {
        OR: [
          {
            alocacoes: { some: { pessoaId: a.pessoaId } },
            ordemServico: { status: 'ATIVA' },
          },
          { id: a.itemOsId },
        ],
      },
      include: {
        itemContrato: { select: { descricao: true } },
        ordemServico: { select: { id: true, numero: true } },
      },
      orderBy: [
        { ordemServico: { numero: 'asc' } },
        { itemContrato: { descricao: 'asc' } },
      ],
    });
    return itens.map((i) => ({
      itemOsId: i.id,
      os: i.ordemServico,
      perfil: i.itemContrato.descricao,
    }));
  }

  /** APR-01, APR-05 e D24: valida um ou vários, tudo ou nada. */
  async validar(usuario: UsuarioSessao, ids: string[]) {
    const unicos = [...new Set(ids.filter((x) => typeof x === 'string'))];
    if (!unicos.length) {
      throw new BadRequestException('Selecione ao menos um apontamento.');
    }
    return this.prisma.$transaction(async (tx) => {
      await travarApontamentos(tx, unicos);
      const feitos = [];
      for (const id of unicos) {
        const a = await this.buscar(tx, id);
        const os = a.itemOs.ordemServico;
        await this.exigirGestao(usuario, os.unidadeId);
        const motivo = motivoParaNaoValidar(
          a.status,
          await situacaoDoPeriodo(tx, os.id, a.data),
        );
        if (motivo) throw new BadRequestException(motivo);
        const horas = horasAFaturar(
          a.minutosRegulares,
          a.minutosBanco,
          a.minutosExtra,
          percentualEfetivo(os.contrato.percentualHoraExtra),
        );
        feitos.push(
          await tx.apontamento.update({
            where: { id },
            data: {
              status: 'VALIDADO',
              ...horas,
              avaliadoPorId: usuario.id,
              avaliadoEm: new Date(),
            },
            include: INCLUIR,
          }),
        );
      }
      return feitos.map(paraResposta);
    });
  }

  /** APR-03 e D40: recusa final, com motivo; o saldo volta. */
  async recusar(usuario: UsuarioSessao, id: string, motivo: string) {
    const salvo = await this.prisma.$transaction(async (tx) => {
      await travarApontamentos(tx, [id]);
      const a = await this.buscar(tx, id);
      await this.exigirGestao(usuario, a.itemOs.ordemServico.unidadeId);
      const erro = motivoParaNaoRecusar(a.status, motivo);
      if (erro) throw new BadRequestException(erro);
      return tx.apontamento.update({
        where: { id },
        data: {
          status: 'REJEITADO',
          motivoRejeicao: motivo.trim(),
          avaliadoPorId: usuario.id,
          avaliadoEm: new Date(),
        },
        include: INCLUIR,
      });
    });
    return paraResposta(salvo);
  }

  /** APR-04: o validado volta a aguardar enquanto o período está aberto. */
  async desfazer(usuario: UsuarioSessao, id: string) {
    const salvo = await this.prisma.$transaction(async (tx) => {
      await travarApontamentos(tx, [id]);
      const a = await this.buscar(tx, id);
      const os = a.itemOs.ordemServico;
      await this.exigirGestao(usuario, os.unidadeId);
      const erro = motivoParaNaoDesfazer(
        a.status,
        a.periodoFaturamentoId
          ? 'FECHADO'
          : await situacaoDoPeriodo(tx, os.id, a.data),
      );
      if (erro) throw new BadRequestException(erro);
      return tx.apontamento.update({
        where: { id },
        data: {
          status: 'ENVIADO',
          percentualExtra: null,
          minutosFaturaveis: null,
          avaliadoPorId: null,
          avaliadoEm: null,
        },
        include: INCLUIR,
      });
    });
    return paraResposta(salvo);
  }

  /**
   * P9: o recusado volta a aguardar. As horas tinham voltado ao saldo, então
   * valem de novo as checagens do registro, sem contar o próprio apontamento.
   */
  async desfazerRecusa(usuario: UsuarioSessao, id: string) {
    const salvo = await this.prisma.$transaction(async (tx) => {
      await travarApontamentos(tx, [id]);
      const a = await this.buscar(tx, id);
      const os = a.itemOs.ordemServico;
      await this.exigirGestao(usuario, os.unidadeId);
      const periodo = await situacaoDoPeriodo(tx, os.id, a.data);
      const erroStatus = motivoParaNaoDesfazerRecusa(a.status, periodo);
      if (erroStatus) throw new BadRequestException(erroStatus);

      const item = await tx.itemOS.findUniqueOrThrow({
        where: { id: a.itemOsId },
        select: { id: true, quantidadeMinutos: true },
      });
      const percentual = percentualEfetivo(os.contrato.percentualHoraExtra);
      // D18: trava o perfil para o saldo não passar do limite.
      await tx.$queryRaw`SELECT id FROM itens_os WHERE id = ${item.id}::uuid FOR UPDATE`;
      const [outros, consumo] = await Promise.all([
        this.outrosDoDia(tx, a.pessoaId, a.data, a.id),
        tx.apontamento.findMany({
          where: { itemOsId: item.id, id: { not: a.id } },
          select: CONSUMO,
        }),
      ]);
      const erro = verificarApontamento({
        hoje: hojeEmSaoPaulo(),
        data: dataIso(a.data),
        entradaMinuto: a.entradaMinuto,
        saidaMinuto: a.saidaMinuto,
        descricao: a.descricao,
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
        porGestao: true,
      });
      if (erro) {
        throw new BadRequestException(
          `Não foi possível desfazer a recusa: ${erro}`,
        );
      }
      return tx.apontamento.update({
        where: { id },
        data: {
          status: 'ENVIADO',
          motivoRejeicao: null,
          avaliadoPorId: null,
          avaliadoEm: null,
          recusaDesfeitaEm: new Date(),
        },
        include: INCLUIR,
      });
    });
    return paraResposta(salvo);
  }

  /** P5: a gestão ajusta o apontamento com as mesmas checagens do registro. */
  async ajustar(usuario: UsuarioSessao, id: string, pedido: AjustePedido) {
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

    const salvo = await this.prisma.$transaction(async (tx) => {
      // O ciclo da data nova entra antes, para manter a ordem das travas.
      await travarCiclosDasDatas(tx, [dataBanco(pedido.data)]);
      await travarApontamentos(tx, [id]);
      const a = await this.buscar(tx, id);
      const origem = a.itemOs.ordemServico;
      await this.exigirGestao(usuario, origem.unidadeId);
      const erroStatus = motivoParaNaoAjustar(
        a.status,
        await situacaoDoPeriodo(tx, origem.id, a.data),
        pedido.justificativa,
      );
      if (erroStatus) throw new BadRequestException(erroStatus);

      const item = await this.itemDestino(tx, a, pedido.itemOsId);
      const os = item.ordemServico;
      await this.exigirGestao(usuario, os.unidadeId);
      const percentual = percentualEfetivo(os.contrato.percentualHoraExtra);
      const data = dataBanco(pedido.data);

      // D18: trava o perfil de destino para o saldo não passar do limite.
      await tx.$queryRaw`SELECT id FROM itens_os WHERE id = ${item.id}::uuid FOR UPDATE`;
      const [periodo, outros, consumo] = await Promise.all([
        situacaoDoPeriodo(tx, os.id, data),
        this.outrosDoDia(tx, a.pessoaId, data, a.id),
        tx.apontamento.findMany({
          where: { itemOsId: item.id, id: { not: a.id } },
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
        porGestao: true,
      });
      const calculo = calcularMinutos(entradaMinuto, saidaMinuto);
      if (erro || !calculo) {
        throw new BadRequestException(
          erro ?? 'A saída precisa ser depois da entrada.',
        );
      }

      return tx.apontamento.update({
        where: { id },
        data: {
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
          justificativaAjuste: pedido.justificativa.trim(),
          ajustadoPorId: usuario.id,
          ajustadoEm: new Date(),
          // O validado continua validado, com o total recalculado (D24).
          ...(a.status === 'VALIDADO'
            ? horasAFaturar(
                calculo.regulares,
                calculo.banco,
                calculo.extra,
                percentual,
              )
            : {}),
        },
        include: INCLUIR,
      });
    });
    return paraResposta(salvo);
  }

  /** Os outros apontamentos que contam no dia do profissional. */
  private outrosDoDia(tx: Tx, pessoaId: string, data: Date, exceto: string) {
    return tx.apontamento.findMany({
      where: {
        pessoaId,
        data,
        status: { not: 'REJEITADO' },
        id: { not: exceto },
      },
      select: {
        entradaMinuto: true,
        saidaMinuto: true,
        minutosTrabalhados: true,
      },
    });
  }

  private async itemDestino(tx: Tx, a: ApontamentoDaLista, itemOsId: string) {
    const item = itemOsId
      ? await tx.itemOS
          .findFirst({
            where: {
              id: itemOsId,
              OR: [
                { alocacoes: { some: { pessoaId: a.pessoaId } } },
                { id: a.itemOsId },
              ],
            },
            include: { ordemServico: DA_OS },
          })
          .catch(nenhum)
      : null;
    if (!item) {
      throw new BadRequestException(
        'O profissional não está alocado neste perfil da OS.',
      );
    }
    return item;
  }

  private async buscar(tx: Tx, id: string) {
    const a = await tx.apontamento
      .findUnique({ where: { id }, include: LISTA })
      .catch(nenhum);
    if (!a) throw new NotFoundException('Apontamento não encontrado.');
    return a;
  }

  /** APR-02: admin valida tudo; gestor, as OS da árvore da própria unidade. */
  private async exigirGestao(usuario: UsuarioSessao, unidadeId: string) {
    if (usuario.perfis.includes('ADMIN')) return;
    const minha = usuario.unidade?.id;
    if (
      usuario.perfis.includes('GESTOR') &&
      minha &&
      unidadeNaArvore(minha, unidadeId, await this.unidades())
    ) {
      return;
    }
    throw new ForbiddenException(
      'Você só valida horas das OS da sua unidade e das unidades abaixo dela.',
    );
  }

  private osVisiveis(usuario: UsuarioSessao) {
    return osVisiveisPara(this.prisma, usuario);
  }

  private unidades() {
    return this.prisma.unidade.findMany({ select: { id: true, paiId: true } });
  }
}

interface Ciclo {
  id: string;
  nome: string;
  inicio: Date;
  fim: Date;
  status: 'ABERTO' | 'FECHADO';
  periodos: { ordemServicoId: string }[];
}

/** P8: o período da data e se ele já fechou para a OS (o ciclo todo ou a OS). */
function periodoDaLinha(a: ApontamentoDaLista, ciclos: Ciclo[]) {
  const ciclo = ciclos.find((c) => c.inicio <= a.data && c.fim >= a.data);
  if (!ciclo) return null;
  const osId = a.itemOs.ordemServico.id;
  const fechado =
    ciclo.status === 'FECHADO' ||
    ciclo.periodos.some((p) => p.ordemServicoId === osId) ||
    a.periodoFaturamentoId !== null;
  return { id: ciclo.id, nome: ciclo.nome, fechado };
}

function paraLinha(a: ApontamentoDaLista, ciclos: Ciclo[]) {
  const os = a.itemOs.ordemServico;
  const percentual =
    a.percentualExtra ?? percentualEfetivo(os.contrato.percentualHoraExtra);
  return {
    ...paraResposta({
      ...a,
      itemOs: {
        id: a.itemOs.id,
        itemContrato: a.itemOs.itemContrato,
        ordemServico: { id: os.id, numero: os.numero },
      },
    }),
    pessoa: a.pessoa,
    avaliadoPor: a.avaliadoPor,
    avaliadoEm: a.avaliadoEm?.toISOString() ?? null,
    periodo: periodoDaLinha(a, ciclos),
    percentualExtra: percentual,
    minutosAFaturar:
      a.minutosFaturaveis ??
      previsaoMinutos(
        a.minutosRegulares,
        a.minutosBanco,
        a.minutosExtra,
        percentual,
      ),
  };
}
