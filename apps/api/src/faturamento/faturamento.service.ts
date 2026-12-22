import { Injectable, NotFoundException } from '@nestjs/common';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { dataIso } from '../apontamento/apontamento.service.js';
import { osVisiveisPara } from '../os/visibilidade.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type LinhaCalculada,
  agruparFaturamento,
  emCentavos,
  emReais,
} from './regras/faturamento.js';
import { paraFaturavel, validadosDoCiclo } from './validados.js';

const PERIODO = {
  id: true,
  nome: true,
  inicio: true,
  fim: true,
  status: true,
} as const;

@Injectable()
export class FaturamentoService {
  constructor(private readonly prisma: PrismaService) {}

  /** Períodos para o seletor da tela, em ordem de início. */
  async periodos() {
    const ciclos = await this.prisma.periodoMensal.findMany({
      select: PERIODO,
      orderBy: { inicio: 'asc' },
    });
    return ciclos.map(paraPeriodo);
  }

  /**
   * FAT-01, FAT-02, FAT-04: fechado mostra as linhas congeladas; aberto calcula
   * a prévia com a mesma conta. APR-02: só as OS que a pessoa gerencia.
   */
  async doPeriodo(usuario: UsuarioSessao, id: string) {
    const ciclo = await this.prisma.periodoMensal
      .findUnique({ where: { id }, select: PERIODO })
      .catch(() => null);
    if (!ciclo) throw new NotFoundException('Período não encontrado.');
    const os = await osVisiveisPara(this.prisma, usuario);

    const calculadas: LinhaCalculada[] =
      ciclo.status === 'FECHADO'
        ? await this.prisma.linhaFaturamento
            .findMany({
              where: {
                periodoFaturamento: {
                  periodoMensalId: ciclo.id,
                  ordemServico: os,
                },
              },
            })
            .then((linhas) =>
              linhas.map((l) => ({
                ...l,
                valorHora: emReais(emCentavos(l.valorHora.toString())),
                valor: emReais(emCentavos(l.valor.toString())),
              })),
            )
        : agruparFaturamento(
            (await validadosDoCiclo(this.prisma, ciclo, os)).map(paraFaturavel),
          );

    const linhas = await this.comNomes(calculadas);
    return {
      periodo: paraPeriodo(ciclo),
      linhas,
      minutos: linhas.reduce((s, l) => s + l.minutosFaturaveis, 0),
      profissionais: new Set(linhas.map((l) => l.pessoa.id)).size,
      valor: emReais(linhas.reduce((s, l) => s + emCentavos(l.valor), 0)),
    };
  }

  /** Troca os ids por nome da pessoa, perfil e OS, em ordem de nome. */
  private async comNomes(linhas: LinhaCalculada[]) {
    const [pessoas, itens] = await Promise.all([
      this.prisma.pessoa.findMany({
        where: { id: { in: linhas.map((l) => l.pessoaId) } },
        select: { id: true, nome: true },
      }),
      this.prisma.itemOS.findMany({
        where: { id: { in: linhas.map((l) => l.itemOsId) } },
        select: {
          id: true,
          itemContrato: { select: { descricao: true } },
          ordemServico: { select: { id: true, numero: true } },
        },
      }),
    ]);
    const pessoa = new Map(pessoas.map((p) => [p.id, p]));
    const item = new Map(itens.map((i) => [i.id, i]));
    return linhas
      .map((l) => {
        const i = item.get(l.itemOsId);
        return {
          pessoa: pessoa.get(l.pessoaId) ?? { id: l.pessoaId, nome: '' },
          perfil: i?.itemContrato.descricao ?? '',
          os: i?.ordemServico ?? { id: '', numero: '' },
          itemOsId: l.itemOsId,
          minutosRegulares: l.minutosRegulares,
          minutosBanco: l.minutosBanco,
          minutosExtra: l.minutosExtra,
          minutosFaturaveis: l.minutosFaturaveis,
          valorHora: l.valorHora,
          valor: l.valor,
        };
      })
      .sort(
        (a, b) =>
          a.pessoa.nome.localeCompare(b.pessoa.nome, 'pt-BR') ||
          a.os.numero.localeCompare(b.os.numero) ||
          a.perfil.localeCompare(b.perfil, 'pt-BR'),
      );
  }
}

function paraPeriodo(c: {
  id: string;
  nome: string;
  inicio: Date;
  fim: Date;
  status: 'ABERTO' | 'FECHADO';
}) {
  return {
    id: c.id,
    nome: c.nome,
    inicio: dataIso(c.inicio),
    fim: dataIso(c.fim),
    status: c.status,
  };
}
