/** Regras puras do módulo 7 (docs/specs/07-faturamento.md). */

export interface ApontamentoFaturavel {
  pessoaId: string;
  itemOsId: string;
  minutosRegulares: number;
  minutosBanco: number;
  minutosExtra: number;
  /** Total a faturar gravado na validação, com a extra já multiplicada (FAT-05). */
  minutosFaturaveis: number;
  /** Valor da hora do perfil, em reais com até duas casas ("150.00"). */
  valorHora: string;
}

export interface LinhaCalculada {
  pessoaId: string;
  itemOsId: string;
  minutosRegulares: number;
  minutosBanco: number;
  minutosExtra: number;
  minutosFaturaveis: number;
  valorHora: string;
  valor: string;
}

/** "150.5" -> 15050. Evita ponto flutuante nos centavos. */
export function emCentavos(reais: string): number {
  const [inteiro, fracao = ''] = reais.trim().split('.');
  return Number(inteiro) * 100 + Number(fracao.padEnd(2, '0').slice(0, 2));
}

/** 15050 -> "150.50". */
export function emReais(centavos: number): string {
  const resto = String(centavos % 100).padStart(2, '0');
  return `${Math.trunc(centavos / 100)}.${resto}`;
}

/** FAT-02: minutos x tarifa / 60, arredondado a centavos (meio centavo sobe). */
export function valorDoGrupo(
  minutos: number,
  valorHoraCentavos: number,
): number {
  return Math.round((minutos * valorHoraCentavos) / 60);
}

/** FAT-01, FAT-02, FAT-05: um grupo por pessoa e perfil da OS, na ordem de chegada. */
export function agruparFaturamento(
  apontamentos: readonly ApontamentoFaturavel[],
): LinhaCalculada[] {
  const grupos = new Map<string, Omit<LinhaCalculada, 'valor'>>();
  for (const a of apontamentos) {
    const chave = `${a.pessoaId}|${a.itemOsId}`;
    const g = grupos.get(chave) ?? {
      pessoaId: a.pessoaId,
      itemOsId: a.itemOsId,
      minutosRegulares: 0,
      minutosBanco: 0,
      minutosExtra: 0,
      minutosFaturaveis: 0,
      valorHora: emReais(emCentavos(a.valorHora)),
    };
    g.minutosRegulares += a.minutosRegulares;
    g.minutosBanco += a.minutosBanco;
    g.minutosExtra += a.minutosExtra;
    g.minutosFaturaveis += a.minutosFaturaveis;
    grupos.set(chave, g);
  }
  return [...grupos.values()].map((g) => ({
    ...g,
    valor: emReais(valorDoGrupo(g.minutosFaturaveis, emCentavos(g.valorHora))),
  }));
}
