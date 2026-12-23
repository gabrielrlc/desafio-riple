import type { StatusOs } from '../../os/regras/os.js';
import { previsaoMinutos } from '../../os/regras/saldo.js';
import { calcularMinutos } from './calculo.js';
import { emTexto, LIMITE, passaDe } from '../../limites.js';

const LIMITE_DIA = 12 * 60;
const DESCRICAO_MINIMA = 10;

/** Outro apontamento da pessoa no mesmo dia (sem os recusados). */
export interface OutroDoDia {
  entradaMinuto: number;
  saidaMinuto: number;
  minutosTrabalhados: number;
}

export interface ContextoApontamento {
  /** Data de hoje no fuso do projeto, AAAA-MM-DD. */
  hoje: string;
  data: string;
  entradaMinuto: number;
  saidaMinuto: number;
  descricao: string;
  os: { status: StatusOs; inicio: string; fim: string };
  /** Situação do período da OS para a data. */
  periodo: 'SEM_PERIODO' | 'ABERTO' | 'FECHADO';
  outrosDoDia: OutroDoDia[];
  /** Saldo do perfil sem contar o próprio apontamento. */
  saldoMinutos: number;
  percentualExtra: number;
  /** P5: ajuste feito pela gestão, e não pelo próprio profissional. */
  porGestao?: boolean;
}

/** D37: "8h", "4h05", "-1h30". */
export function formatarMinutos(minutos: number): string {
  const sinal = minutos < 0 ? '-' : '';
  const total = Math.abs(minutos);
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  return `${sinal}${horas}h${resto ? String(resto).padStart(2, '0') : ''}`;
}

function verificarDia(
  c: ContextoApontamento,
  trabalhados: number,
): string | null {
  const cruza = c.outrosDoDia.some(
    (o) => c.entradaMinuto < o.saidaMinuto && o.entradaMinuto < c.saidaMinuto,
  );
  if (cruza) {
    return c.porGestao
      ? 'Este horário coincide com outro apontamento do mesmo profissional no mesmo dia.'
      : 'Este horário coincide com outro apontamento seu no mesmo dia.';
  }
  const doDia = c.outrosDoDia.reduce((s, o) => s + o.minutosTrabalhados, 0);
  if (doDia + trabalhados > LIMITE_DIA) {
    return 'O total do dia ultrapassa o limite de 12 horas trabalhadas.';
  }
  return null;
}

function verificarOsEPeriodo(c: ContextoApontamento): string | null {
  if (c.os.status !== 'ATIVA') return 'Esta ordem de serviço não está ativa.';
  if (c.data < c.os.inicio || c.data > c.os.fim) {
    return 'A data está fora da vigência da ordem de serviço.';
  }
  if (c.periodo === 'SEM_PERIODO') {
    return 'Não há período de faturamento para esta data.';
  }
  if (c.periodo === 'FECHADO')
    return 'Esta data pertence a um período já fechado.';
  return null;
}

/**
 * AP-01, AP-03, AP-04, AP-05, AP-08, D9 e D18, na ordem do protótipo v4.
 * Devolve a primeira mensagem de erro, ou null se o apontamento pode ser gravado.
 */
export function verificarApontamento(c: ContextoApontamento): string | null {
  const calculo = calcularMinutos(c.entradaMinuto, c.saidaMinuto);
  if (!calculo) return 'A saída precisa ser depois da entrada.';
  if (c.data > c.hoje) return 'Não é possível registrar horas em data futura.';
  if ((c.descricao ?? '').trim().length < DESCRICAO_MINIMA) {
    return 'Descreva as atividades com pelo menos 10 caracteres.';
  }
  if (passaDe(c.descricao, LIMITE.texto)) {
    return `A descrição das atividades pode ter no máximo ${emTexto(LIMITE.texto)} caracteres.`;
  }
  const erro = verificarOsEPeriodo(c) ?? verificarDia(c, calculo.trabalhados);
  if (erro) return erro;
  const previsao = previsaoMinutos(
    calculo.regulares,
    calculo.banco,
    calculo.extra,
    c.percentualExtra,
  );
  if (previsao > c.saldoMinutos) {
    return `Saldo insuficiente na ordem de serviço: este registro pode consumir ${formatarMinutos(previsao)} e o saldo disponível é ${formatarMinutos(c.saldoMinutos)}. Procure a gestão da OS.`;
  }
  return null;
}
