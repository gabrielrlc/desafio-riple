import { deCentavos, paraCentavos } from './dinheiro.js';
import { emTexto, LIMITE, passaDe } from '../../limites.js';

/** Parâmetro global da hora extra quando o contrato não tem o seu (D19). */
export const PERCENTUAL_HORA_EXTRA_PADRAO = 150;

export interface ItemNovo {
  descricao: string;
  quantidadeMinutos: number;
  valorHora: string;
}

export interface ContratoNovo {
  numero: string;
  objeto: string;
  inicio: string;
  fim: string;
  percentualHoraExtra: number | null;
  fornecedorAtivo: boolean;
  itens: ItemNovo[];
}

/** CAD-08: vazio vale o parâmetro global. */
export function percentualEfetivo(percentual: number | null): number {
  return percentual ?? PERCENTUAL_HORA_EXTRA_PADRAO;
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** CAD-04, CAD-08 e D28. Devolve as mensagens de erro; vazio = válido. */
export function validarContrato(c: ContratoNovo): string[] {
  const erros: string[] = [];
  if (!c.numero?.trim()) erros.push('Informe o número do contrato.');
  if (!c.objeto?.trim()) erros.push('Informe o objeto do contrato.');
  if (passaDe(c.numero, LIMITE.numero))
    erros.push(
      `O número do contrato pode ter no máximo ${emTexto(LIMITE.numero)} caracteres.`,
    );
  if (passaDe(c.objeto, LIMITE.texto))
    erros.push(
      `O objeto pode ter no máximo ${emTexto(LIMITE.texto)} caracteres.`,
    );
  if (!c.fornecedorAtivo) erros.push('O fornecedor precisa estar ativo.');

  if (!DATA.test(c.inicio ?? '') || !DATA.test(c.fim ?? '')) {
    erros.push('Informe o início e o fim da vigência.');
  } else if (c.fim < c.inicio) {
    erros.push('O fim da vigência deve ser depois do início.');
  }

  if (c.percentualHoraExtra !== null) {
    if (!Number.isInteger(c.percentualHoraExtra)) {
      erros.push('O percentual da hora extra deve ser um número inteiro.');
    } else if (c.percentualHoraExtra < 100) {
      erros.push('O percentual da hora extra não pode ser menor que 100%.');
    }
  }

  if (!c.itens?.length)
    erros.push('O contrato precisa de ao menos um perfil profissional.');
  (c.itens ?? []).forEach((item, i) => {
    const n = `Perfil ${i + 1}`;
    if (!item.descricao?.trim()) erros.push(`${n}: informe o nome do perfil.`);
    if (passaDe(item.descricao, LIMITE.nome))
      erros.push(
        `${n}: o nome pode ter no máximo ${emTexto(LIMITE.nome)} caracteres.`,
      );
    if (
      !Number.isInteger(item.quantidadeMinutos) ||
      item.quantidadeMinutos <= 0
    ) {
      erros.push(`${n}: as horas contratadas devem ser maiores que zero.`);
    }
    const centavos = paraCentavos(item.valorHora);
    if (!(centavos > 0))
      erros.push(`${n}: o valor da hora deve ser maior que zero.`);
  });
  return erros;
}

/** CAD-05: capacidade e valor são a soma dos itens (calculados, não guardados). */
export function totaisDoContrato(
  itens: { quantidadeMinutos: number; valorHora: string }[],
): {
  capacidadeMinutos: number;
  valorTotal: string;
} {
  let capacidadeMinutos = 0;
  let minutosVezesCentavos = 0;
  for (const item of itens) {
    capacidadeMinutos += item.quantidadeMinutos;
    minutosVezesCentavos +=
      item.quantidadeMinutos * paraCentavos(item.valorHora);
  }
  return {
    capacidadeMinutos,
    valorTotal: deCentavos(Math.round(minutosVezesCentavos / 60)),
  };
}
