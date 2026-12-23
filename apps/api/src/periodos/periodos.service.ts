import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UsuarioSessao } from '../acesso/usuario.js';
import {
  dataBanco,
  dataIso,
  hojeEmSaoPaulo,
} from '../apontamento/apontamento.service.js';
import {
  agruparFaturamento,
  emCentavos,
  emReais,
} from '../faturamento/regras/faturamento.js';
import { paraFaturavel, validadosDoCiclo } from '../faturamento/validados.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { travarCiclo } from '../prisma/travas.js';
import {
  type NovoPeriodo,
  motivoParaNaoCriar,
  motivoParaNaoFechar,
  motivoParaNaoReabrir,
} from './regras/periodos.js';

type Tx = Prisma.TransactionClient;

const CICLO = {
  id: true,
  nome: true,
  inicio: true,
  fim: true,
  status: true,
  periodos: { select: { minutosTotal: true } },
} satisfies Prisma.PeriodoMensalSelect;

type Ciclo = Prisma.PeriodoMensalGetPayload<{ select: typeof CICLO }>;

@Injectable()
export class PeriodosService {
  constructor(private readonly prisma: PrismaService) {}

  /** PER-01 e P6: ciclos em ordem de início, com o que impede o fechamento. */
  async listar() {
    const ciclos = await this.prisma.periodoMensal.findMany({
      select: CICLO,
      orderBy: { inicio: 'asc' },
    });
    return Promise.all(ciclos.map((c) => this.resumo(this.prisma, c)));
  }

  /** PER-01 */
  async criar(pedido: NovoPeriodo) {
    const existentes = await this.prisma.periodoMensal.findMany({
      select: { inicio: true, fim: true },
    });
    const erro = motivoParaNaoCriar(
      pedido,
      existentes.map((p) => ({
        inicio: dataIso(p.inicio),
        fim: dataIso(p.fim),
      })),
    );
    if (erro) throw new BadRequestException(erro);
    const criado = await this.prisma.periodoMensal.create({
      data: {
        referencia: pedido.inicio,
        nome: pedido.nome.trim(),
        inicio: dataBanco(pedido.inicio),
        fim: dataBanco(pedido.fim),
      },
      select: CICLO,
    });
    return this.resumo(this.prisma, criado);
  }

  /**
   * PER-05, D11, D45 e PER-08: fecha o ciclo inteiro. Cada OS com horas
   * validadas no ciclo ganha o seu período fechado, com uma linha congelada por
   * pessoa e perfil, e os validados ficam ligados a ele.
   */
  fechar(usuario: UsuarioSessao, id: string) {
    return this.prisma.$transaction(async (tx) => {
      // #28: espera as mudanças de apontamento em andamento e barra as novas.
      await travarCiclo(tx, (await this.buscar(tx, id)).id);
      const ciclo = await this.buscar(tx, id);
      const situacao = await this.situacao(tx, ciclo);
      const erro = motivoParaNaoFechar(
        { status: ciclo.status, fim: dataIso(ciclo.fim) },
        { ...situacao, hoje: hojeEmSaoPaulo() },
      );
      if (erro) throw new BadRequestException(erro);

      const agora = new Date();
      const fechado = {
        status: 'FECHADO' as const,
        fechadoEm: agora,
        fechadoPorId: usuario.id,
      };
      // Períodos de OS sem horas no ciclo também fecham, zerados.
      await tx.periodoFaturamento.updateMany({
        where: { periodoMensalId: ciclo.id },
        data: { ...fechado, minutosTotal: 0, valorTotal: '0.00' },
      });

      const validados = await validadosDoCiclo(tx, ciclo);
      const porOs = new Map<string, typeof validados>();
      for (const a of validados) {
        const daOs = porOs.get(a.itemOs.ordemServicoId) ?? [];
        daOs.push(a);
        porOs.set(a.itemOs.ordemServicoId, daOs);
      }
      for (const [ordemServicoId, apontamentos] of porOs) {
        const linhas = agruparFaturamento(apontamentos.map(paraFaturavel));
        const totais = {
          minutosTotal: linhas.reduce((s, l) => s + l.minutosFaturaveis, 0),
          valorTotal: emReais(
            linhas.reduce((s, l) => s + emCentavos(l.valor), 0),
          ),
        };
        const periodo = await tx.periodoFaturamento.upsert({
          where: {
            periodoMensalId_ordemServicoId: {
              periodoMensalId: ciclo.id,
              ordemServicoId,
            },
          },
          update: { ...fechado, ...totais },
          create: {
            periodoMensalId: ciclo.id,
            ordemServicoId,
            ...fechado,
            ...totais,
          },
          select: { id: true },
        });
        await tx.linhaFaturamento.deleteMany({
          where: { periodoFaturamentoId: periodo.id },
        });
        await tx.linhaFaturamento.createMany({
          data: linhas.map((l) => ({ ...l, periodoFaturamentoId: periodo.id })),
        });
        await tx.apontamento.updateMany({
          where: { id: { in: apontamentos.map((a) => a.id) } },
          data: { periodoFaturamentoId: periodo.id },
        });
      }

      const salvo = await tx.periodoMensal.update({
        where: { id: ciclo.id },
        data: fechado,
        select: CICLO,
      });
      return this.resumo(tx, salvo);
    });
  }

  /** PER-12: desfaz o fechamento do ciclo inteiro. */
  reabrir(id: string) {
    return this.prisma.$transaction(async (tx) => {
      await travarCiclo(tx, (await this.buscar(tx, id)).id);
      const ciclo = await this.buscar(tx, id);
      const erro = motivoParaNaoReabrir(ciclo.status);
      if (erro) throw new BadRequestException(erro);
      const doCiclo = { periodoFaturamento: { periodoMensalId: ciclo.id } };
      await tx.linhaFaturamento.deleteMany({ where: doCiclo });
      await tx.apontamento.updateMany({
        where: doCiclo,
        data: { periodoFaturamentoId: null },
      });
      const aberto = {
        status: 'ABERTO' as const,
        fechadoEm: null,
        fechadoPorId: null,
      };
      await tx.periodoFaturamento.updateMany({
        where: { periodoMensalId: ciclo.id },
        data: { ...aberto, minutosTotal: null, valorTotal: null },
      });
      const salvo = await tx.periodoMensal.update({
        where: { id: ciclo.id },
        data: aberto,
        select: CICLO,
      });
      return this.resumo(tx, salvo);
    });
  }

  private async buscar(tx: Tx, id: string) {
    const ciclo = await tx.periodoMensal
      .findUnique({ where: { id }, select: CICLO })
      .catch(() => null);
    if (!ciclo) throw new NotFoundException('Período não encontrado.');
    return ciclo;
  }

  /** Pendentes do ciclo (qualquer OS) e se há ciclo anterior aberto. */
  private async situacao(tx: Tx, ciclo: Ciclo) {
    const [pendentes, anterior] = await Promise.all([
      tx.apontamento.count({
        where: {
          status: 'ENVIADO',
          data: { gte: ciclo.inicio, lte: ciclo.fim },
        },
      }),
      tx.periodoMensal.findFirst({
        where: { fim: { lt: ciclo.inicio }, status: 'ABERTO' },
        select: { id: true },
      }),
    ]);
    return { pendentes, anteriorAberto: anterior !== null };
  }

  private async resumo(tx: Tx, ciclo: Ciclo) {
    const [situacao, validados] = await Promise.all([
      this.situacao(tx, ciclo),
      validadosDoCiclo(tx, ciclo),
    ]);
    const minutos =
      ciclo.status === 'FECHADO'
        ? ciclo.periodos.reduce((s, p) => s + (p.minutosTotal ?? 0), 0)
        : validados.reduce((s, a) => s + (a.minutosFaturaveis ?? 0), 0);
    return {
      id: ciclo.id,
      nome: ciclo.nome,
      inicio: dataIso(ciclo.inicio),
      fim: dataIso(ciclo.fim),
      status: ciclo.status,
      validados: validados.length,
      pendentes: situacao.pendentes,
      minutos,
      bloqueio:
        ciclo.status === 'ABERTO'
          ? motivoParaNaoFechar(
              { status: ciclo.status, fim: dataIso(ciclo.fim) },
              { ...situacao, hoje: hojeEmSaoPaulo() },
            )
          : null,
    };
  }
}
