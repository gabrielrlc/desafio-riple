import { emTexto, LIMITE, passaDe } from '../../limites.js';

/** Regras puras do módulo 6 (docs/specs/06-periodos.md). Datas em AAAA-MM-DD. */

export type StatusPeriodo = 'ABERTO' | 'FECHADO';

export interface NovoPeriodo {
  nome: string;
  inicio: string;
  fim: string;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** PER-01: nome, fim depois do início e sem coincidir com outro período. */
export function motivoParaNaoCriar(
  novo: NovoPeriodo,
  existentes: readonly { inicio: string; fim: string }[],
): string | null {
  if (!novo.nome.trim()) return 'Informe o nome do período.';
  if (passaDe(novo.nome, LIMITE.nome))
    return `O nome do período pode ter no máximo ${emTexto(LIMITE.nome)} caracteres.`;
  if (!DATA.test(novo.inicio) || !DATA.test(novo.fim)) {
    return 'Informe o início e o fim do período.';
  }
  if (novo.fim <= novo.inicio) {
    return 'O fim do período precisa ser depois do início.';
  }
  const coincide = existentes.some(
    (p) => novo.inicio <= p.fim && p.inicio <= novo.fim,
  );
  return coincide
    ? 'As datas coincidem com outro período já cadastrado.'
    : null;
}

/**
 * PER-05, D11, D45 e PER-08: fecha o período terminado, sem pendência e com os
 * anteriores fechados. A ordem das mensagens é a da v5.
 */
export function motivoParaNaoFechar(
  periodo: { status: StatusPeriodo; fim: string },
  situacao: { pendentes: number; anteriorAberto: boolean; hoje: string },
): string | null {
  if (periodo.status === 'FECHADO') return 'O período já está fechado.';
  if (situacao.pendentes > 0) {
    return `${situacao.pendentes} apontamento(s) aguardando validação`;
  }
  if (situacao.anteriorAberto) return 'Feche antes o período anterior';
  if (periodo.fim >= situacao.hoje) return 'Período em andamento';
  return null;
}

/** PER-12: só o fechado reabre. */
export function motivoParaNaoReabrir(status: StatusPeriodo): string | null {
  return status === 'FECHADO' ? null : 'O período já está aberto.';
}
