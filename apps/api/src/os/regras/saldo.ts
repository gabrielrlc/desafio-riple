export type SituacaoApontamento = 'ENVIADO' | 'VALIDADO' | 'REJEITADO';

export interface ConsumoApontamento {
  status: SituacaoApontamento;
  minutosRegulares: number;
  minutosBanco: number;
  minutosExtra: number;
  minutosFaturaveis: number | null;
}

/**
 * AP-12: divide e arredonda ao minuto inteiro; meio minuto exato arredonda
 * para baixo. Trabalha só com inteiros para não depender de ponto flutuante.
 */
function dividirArredondando(numerador: number, divisor: number): number {
  const inteiro = Math.floor(numerador / divisor);
  const resto = numerador - inteiro * divisor;
  return resto * 2 > divisor ? inteiro + 1 : inteiro;
}

/** D24: regulares + banco + extra multiplicada pelo percentual do contrato. */
export function previsaoMinutos(
  regulares: number,
  banco: number,
  extra: number,
  percentual: number,
): number {
  return regulares + banco + dividirArredondando(extra * percentual, 100);
}

/**
 * SAL-01 e D26: enviado consome a previsão calculada na hora; validado, as
 * horas faturáveis gravadas na validação; rejeitado não consome.
 */
export function consumoDoApontamento(
  a: ConsumoApontamento,
  percentualAtual: number,
): number {
  if (a.status === 'REJEITADO') return 0;
  if (a.status === 'VALIDADO' && a.minutosFaturaveis !== null) {
    return a.minutosFaturaveis;
  }
  return previsaoMinutos(
    a.minutosRegulares,
    a.minutosBanco,
    a.minutosExtra,
    percentualAtual,
  );
}

/** SAL-03: o saldo é controlado por item da OS. */
export function saldoDoItem(
  quantidadeMinutos: number,
  apontamentos: ConsumoApontamento[],
  percentualAtual: number,
): { consumidoMinutos: number; saldoMinutos: number } {
  const consumidoMinutos = apontamentos.reduce(
    (soma, a) => soma + consumoDoApontamento(a, percentualAtual),
    0,
  );
  return {
    consumidoMinutos,
    saldoMinutos: quantidadeMinutos - consumidoMinutos,
  };
}
