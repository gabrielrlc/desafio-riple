import type { Prisma } from '../generated/prisma/client.js';

/** FAT-01: validados com data dentro do ciclo, das OS pedidas. */
export function validadosDoCiclo(
  tx: Prisma.TransactionClient,
  ciclo: { inicio: Date; fim: Date },
  os: Prisma.OrdemServicoWhereInput = {},
) {
  return tx.apontamento.findMany({
    where: {
      status: 'VALIDADO',
      data: { gte: ciclo.inicio, lte: ciclo.fim },
      itemOs: { ordemServico: os },
    },
    select: {
      id: true,
      pessoaId: true,
      itemOsId: true,
      minutosRegulares: true,
      minutosBanco: true,
      minutosExtra: true,
      minutosFaturaveis: true,
      itemOs: { select: { valorHora: true, ordemServicoId: true } },
    },
    orderBy: [{ data: 'asc' }, { entradaMinuto: 'asc' }],
  });
}

export type Validado = Awaited<ReturnType<typeof validadosDoCiclo>>[number];

/** Forma de entrada de agruparFaturamento (FAT-05: usa o total gravado). */
export const paraFaturavel = (a: Validado) => ({
  pessoaId: a.pessoaId,
  itemOsId: a.itemOsId,
  minutosRegulares: a.minutosRegulares,
  minutosBanco: a.minutosBanco,
  minutosExtra: a.minutosExtra,
  minutosFaturaveis: a.minutosFaturaveis ?? 0,
  valorHora: a.itemOs.valorHora.toString(),
});
