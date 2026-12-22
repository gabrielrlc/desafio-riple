/** Minutos de um apontamento, já divididos (AP-08, AP-09). */
export interface CalculoMinutos {
  almoco: number;
  trabalhados: number;
  regulares: number;
  banco: number;
  extra: number;
}

const SEIS_HORAS = 6 * 60;
const ALMOCO = 60;
const JORNADA = 8 * 60;
const BANCO_POR_DIA = 2 * 60;

/** AP-12: "HH:MM" vira minutos desde 00:00; formato ou hora inválidos dão null. */
export function paraMinutos(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm ?? '');
  if (!m) return null;
  const horas = Number(m[1]);
  const minutos = Number(m[2]);
  if (horas > 23 || minutos > 59) return null;
  return horas * 60 + minutos;
}

/**
 * AP-08 e AP-09: acima de 6h corridas desconta 1h de almoço; regulares até a
 * jornada de 8h; do excedente, até 2h vão para o banco e o resto é extra.
 * Saída igual ou antes da entrada dá null.
 */
export function calcularMinutos(
  entradaMinuto: number,
  saidaMinuto: number,
): CalculoMinutos | null {
  const corridos = saidaMinuto - entradaMinuto;
  if (corridos <= 0) return null;
  const almoco = corridos > SEIS_HORAS ? ALMOCO : 0;
  const trabalhados = corridos - almoco;
  const regulares = Math.min(trabalhados, JORNADA);
  const banco = Math.min(trabalhados - regulares, BANCO_POR_DIA);
  const extra = trabalhados - regulares - banco;
  return { almoco, trabalhados, regulares, banco, extra };
}
