/**
 * Divisão das horas do dia (AP-08, AP-09), só para mostrar o quadro enquanto a
 * pessoa digita. Quem decide é a API, que recalcula tudo ao gravar.
 */

export interface QuadroHoras {
  almoco: number;
  trabalhados: number;
  regulares: number;
  banco: number;
  extra: number;
}

export type ResultadoQuadro = QuadroHoras | { erro: string };

export const ERRO_HORARIO = 'A saída precisa ser depois da entrada.';

const SEIS_HORAS = 6 * 60;
const ALMOCO = 60;
const JORNADA = 8 * 60;
const BANCO_POR_DIA = 2 * 60;

/** "HH:MM" em minutos desde 00:00; vazio ou inválido dá null. */
export function paraMinutos(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm ?? '');
  if (!m) return null;
  const horas = Number(m[1]);
  const minutos = Number(m[2]);
  if (horas > 23 || minutos > 59) return null;
  return horas * 60 + minutos;
}

/**
 * Acima de 6h corridas desconta 1h de almoço (exatamente 6h não desconta);
 * regulares até 8h; do excedente, até 2h vão para o banco e o resto é extra.
 */
export function calcularQuadro(entrada: string, saida: string): ResultadoQuadro {
  const inicio = paraMinutos(entrada);
  const fim = paraMinutos(saida);
  if (inicio === null || fim === null || fim <= inicio) return { erro: ERRO_HORARIO };
  const corridos = fim - inicio;
  const almoco = corridos > SEIS_HORAS ? ALMOCO : 0;
  const trabalhados = corridos - almoco;
  const regulares = Math.min(trabalhados, JORNADA);
  const banco = Math.min(trabalhados - regulares, BANCO_POR_DIA);
  const extra = trabalhados - regulares - banco;
  return { almoco, trabalhados, regulares, banco, extra };
}

/** Data de hoje (AAAA-MM-DD) no fuso de Brasília, para o limite do campo de data (AP-03). */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}
