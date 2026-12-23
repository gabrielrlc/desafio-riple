import { emTexto, LIMITE, passaDe } from '../../limites.js';
import { previsaoMinutos } from '../../os/regras/saldo.js';

export type StatusApontamento = 'ENVIADO' | 'VALIDADO' | 'REJEITADO';
export type SituacaoPeriodo = 'SEM_PERIODO' | 'ABERTO' | 'FECHADO';

const MINIMO_TEXTO = 10;
const PERIODO_FECHADO = 'Esta data pertence a um período já fechado.';
const curto = (texto: string | null | undefined) =>
  (texto ?? '').trim().length < MINIMO_TEXTO;

/** APR-01: só o que aguarda validação é validado; APR-04: nunca em período fechado. */
export function motivoParaNaoValidar(
  status: StatusApontamento,
  periodo: SituacaoPeriodo,
): string | null {
  if (status !== 'ENVIADO')
    return 'Este apontamento já foi validado ou recusado.';
  if (periodo === 'FECHADO') return PERIODO_FECHADO;
  return null;
}

/** APR-03 e D40: recusa só o que aguarda validação, sempre com motivo. */
export function motivoParaNaoRecusar(
  status: StatusApontamento,
  motivo: string,
): string | null {
  if (status !== 'ENVIADO') {
    return 'Só é possível recusar apontamento aguardando validação.';
  }
  if (curto(motivo)) return 'Descreva o motivo com pelo menos 10 caracteres.';
  if (passaDe(motivo, LIMITE.texto))
    return `O motivo pode ter no máximo ${emTexto(LIMITE.texto)} caracteres.`;
  return null;
}

/** APR-04: o validado volta a aguardar enquanto o período está aberto. */
export function motivoParaNaoDesfazer(
  status: StatusApontamento,
  periodo: SituacaoPeriodo,
): string | null {
  if (status !== 'VALIDADO')
    return 'Só é possível desfazer um apontamento validado.';
  if (periodo === 'FECHADO') return PERIODO_FECHADO;
  return null;
}

/** P9: o recusado volta a aguardar enquanto o período está aberto. */
export function motivoParaNaoDesfazerRecusa(
  status: StatusApontamento,
  periodo: SituacaoPeriodo,
): string | null {
  if (status !== 'REJEITADO') {
    return 'Só é possível desfazer a recusa de um apontamento recusado.';
  }
  if (periodo === 'FECHADO') return PERIODO_FECHADO;
  return null;
}

/** P5: a gestão ajusta o pendente ou o validado, com justificativa. */
export function motivoParaNaoAjustar(
  status: StatusApontamento,
  periodo: SituacaoPeriodo,
  justificativa: string,
): string | null {
  if (status === 'REJEITADO') {
    return 'Só é possível ajustar apontamento aguardando validação ou validado.';
  }
  if (periodo === 'FECHADO') return PERIODO_FECHADO;
  if (curto(justificativa)) {
    return 'Escreva a justificativa do ajuste com pelo menos 10 caracteres.';
  }
  if (passaDe(justificativa, LIMITE.texto)) {
    return `A justificativa pode ter no máximo ${emTexto(LIMITE.texto)} caracteres.`;
  }
  return null;
}

/** D24: na validação, o percentual do contrato é gravado com o total a faturar. */
export function horasAFaturar(
  regulares: number,
  banco: number,
  extra: number,
  percentual: number,
): { percentualExtra: number; minutosFaturaveis: number } {
  return {
    percentualExtra: percentual,
    minutosFaturaveis: previsaoMinutos(regulares, banco, extra, percentual),
  };
}
