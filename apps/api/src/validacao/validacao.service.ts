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
import { previsaoMinutos, saldoDoItem } from '../os/regras/saldo.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  horasAFaturar,
  motivoParaNaoAjustar,
  motivoParaNaoDesfazer,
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

  /** APR-02: pendentes e validados (de período aberto) das OS que a pessoa gerencia. */
  async listar(usuario: UsuarioSessao) {
    const os = await this.osVisiveis(usuario);
    const lista = await this.prisma.apontamento.findMany({
      where: {
        itemOs: { ordemServico: os },
        OR: [
          { status: 'ENVIADO' },
          { status: 'VALIDADO', periodoFaturamentoId: null },
        ],
      },
      include: LISTA,
      orderBy: [{ data: 'asc' }, { entradaMinuto: 'asc' }],
    });
    const itens = lista.map(paraLinha);
    return {
      pendentes: itens.filter((a) => a.status === 'ENVIADO'),
      validados: itens.filter((a) => a.status === 'VALIDADO').reverse(),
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
    const a = await this.buscar(this.prisma, id);
    await this.exigirGestao(usuario, a.itemOs.ordemServico.unidadeId);
    const erro = motivoParaNaoRecusar(a.status, motivo);
    if (erro) throw new BadRequestException(erro);
    const salvo = await this.prisma.apontamento.update({
      where: { id },
      data: {
        status: 'REJEITADO',
        motivoRejeicao: motivo.trim(),
        avaliadoPorId: usuario.id,
        avaliadoEm: new Date(),
      },
      include: INCLUIR,
    });
    return paraResposta(salvo);
  }

  /** APR-04: o validado volta a aguardar enquanto o período está aberto. */
  async desfazer(usuario: UsuarioSessao, id: string) {
    const a = await this.buscar(this.prisma, id);
    const os = a.itemOs.ordemServico;
    await this.exigirGestao(usuario, os.unidadeId);
    const erro = motivoParaNaoDesfazer(
      a.status,
      a.periodoFaturamentoId
        ? 'FECHADO'
        : await situacaoDoPeriodo(this.prisma, os.id, a.data),
    );
    if (erro) throw new BadRequestException(erro);
    const salvo = await this.prisma.apontamento.update({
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
        tx.apontamento.findMany({
          where: {
            pessoaId: a.pessoaId,
            data,
            status: { not: 'REJEITADO' },
            id: { not: a.id },
          },
          select: {
            entradaMinuto: true,
            saidaMinuto: true,
            minutosTrabalhados: true,
          },
        }),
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

  private async osVisiveis(
    usuario: UsuarioSessao,
  ): Promise<Prisma.OrdemServicoWhereInput> {
    if (usuario.perfis.includes('ADMIN')) return {};
    const minha = usuario.unidade?.id;
    if (!usuario.perfis.includes('GESTOR') || !minha) return { id: { in: [] } };
    const unidades = await this.unidades();
    return {
      unidadeId: {
        in: unidades
          .filter((u) => unidadeNaArvore(minha, u.id, unidades))
          .map((u) => u.id),
      },
    };
  }

  private unidades() {
    return this.prisma.unidade.findMany({ select: { id: true, paiId: true } });
  }
}

function paraLinha(a: ApontamentoDaLista) {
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
