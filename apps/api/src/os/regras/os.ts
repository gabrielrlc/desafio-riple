import { emTexto, LIMITE, passaDe } from '../../limites.js';

export type StatusOs = 'ATIVA' | 'SUSPENSA' | 'ENCERRADA';

export interface ItemOsNovo {
  itemContratoId: string;
  quantidadeMinutos: number;
}

export interface OsNova {
  numero: string;
  descricao: string;
  inicio: string;
  fim: string;
  itens: ItemOsNovo[];
}

export interface ItemDoContrato {
  id: string;
  descricao: string;
  ehGrupo: boolean;
  quantidadeMinutos: number;
  /** Soma do que as outras OS já reservaram deste item. */
  reservadoMinutos: number;
}

export interface ContratoDaOs {
  inicio: string;
  fim: string;
  itens: ItemDoContrato[];
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;

function validarVigencia(os: OsNova, contrato: ContratoDaOs): string[] {
  if (!DATA.test(os.inicio ?? '') || !DATA.test(os.fim ?? '')) {
    return ['Informe o início e o fim da vigência.'];
  }
  if (os.fim < os.inicio)
    return ['O fim da vigência deve ser depois do início.'];
  if (os.inicio < contrato.inicio || os.fim > contrato.fim) {
    return ['A vigência da OS precisa estar dentro da vigência do contrato.'];
  }
  return [];
}

function validarItens(itens: ItemOsNovo[], contrato: ContratoDaOs): string[] {
  if (!itens.length) return ['Informe as horas de pelo menos um perfil.'];
  const erros = new Set<string>();
  const vistos = new Set<string>();
  for (const item of itens) {
    const doContrato = contrato.itens.find(
      (i) => i.id === item.itemContratoId && !i.ehGrupo,
    );
    if (!doContrato) {
      erros.add('O perfil não pertence ao contrato da OS.');
      continue;
    }
    if (vistos.has(item.itemContratoId)) {
      erros.add('O mesmo perfil aparece mais de uma vez.');
    }
    vistos.add(item.itemContratoId);
    const q = item.quantidadeMinutos;
    if (!Number.isInteger(q) || q <= 0) {
      erros.add('As horas de cada perfil devem ser maiores que zero.');
    } else if (q > doContrato.quantidadeMinutos - doContrato.reservadoMinutos) {
      erros.add(
        `O contrato não tem horas disponíveis suficientes para "${doContrato.descricao}".`,
      );
    }
  }
  return [...erros];
}

/** OS-01, OS-02 e OS-07. Devolve as mensagens de erro; vazio = válida. */
export function validarOs(os: OsNova, contrato: ContratoDaOs): string[] {
  const erros: string[] = [];
  if (!os.numero?.trim()) erros.push('Informe o número da OS.');
  if (!os.descricao?.trim()) erros.push('Informe a descrição da OS.');
  if (passaDe(os.numero, LIMITE.numero))
    erros.push(
      `O número da OS pode ter no máximo ${emTexto(LIMITE.numero)} caracteres.`,
    );
  if (passaDe(os.descricao, LIMITE.texto))
    erros.push(
      `A descrição da OS pode ter no máximo ${emTexto(LIMITE.texto)} caracteres.`,
    );
  return [
    ...erros,
    ...validarVigencia(os, contrato),
    ...validarItens(os.itens, contrato),
  ];
}

export interface PessoaParaAlocar {
  perfis: string[];
  ativo: boolean;
  fornecedorId: string | null;
}

/** OS-08 e D14: só profissional ativo do fornecedor do contrato. */
export function validarAlocacao(
  pessoa: PessoaParaAlocar,
  fornecedorDoContrato: string,
): string[] {
  if (!pessoa.perfis.includes('ATE')) {
    return ['Só se aloca pessoa com perfil Profissional.'];
  }
  const erros: string[] = [];
  if (!pessoa.ativo)
    erros.push('Profissional desativado não pode ser alocado.');
  if (pessoa.fornecedorId !== fornecedorDoContrato) {
    erros.push('Só se aloca profissional do fornecedor do contrato.');
  }
  return erros;
}

const TRANSICOES: Record<StatusOs, StatusOs[]> = {
  ATIVA: ['SUSPENSA', 'ENCERRADA'],
  SUSPENSA: ['ATIVA', 'ENCERRADA'],
  ENCERRADA: [],
};

/** D39: OS encerrada fica só para leitura; suspensa ainda pode voltar. */
export function podeAlocarNoStatus(status: StatusOs): boolean {
  return status !== 'ENCERRADA';
}

/**
 * P4 (sessão de 22/12): o profissional sai do perfil da OS, a não ser que tenha
 * apontamento aguardando validação nele. Validado e recusado não impedem.
 */
export function motivoParaNaoDesalocar(
  status: StatusOs,
  pendentes: number,
  nome: string,
): string | null {
  if (status === 'ENCERRADA') return 'OS encerrada fica só para leitura.';
  if (pendentes > 0) {
    return `${nome} tem ${pendentes} apontamento(s) aguardando validação nesta OS. Valide ou recuse antes de desalocar.`;
  }
  return null;
}

/** D15, com as transições assumidas na spec 03. */
export function podeMudarStatus(de: StatusOs, para: StatusOs): boolean {
  return TRANSICOES[de]?.includes(para) ?? false;
}

/** AC-05: a unidade alvo é a do gestor ou fica abaixo dela na árvore. */
export function unidadeNaArvore(
  unidadeDoGestor: string,
  unidadeAlvo: string,
  unidades: { id: string; paiId: string | null }[],
): boolean {
  const pai = new Map(unidades.map((u) => [u.id, u.paiId]));
  const visitadas = new Set<string>();
  let atual: string | null | undefined = unidadeAlvo;
  while (atual && !visitadas.has(atual)) {
    if (atual === unidadeDoGestor) return true;
    visitadas.add(atual);
    atual = pai.get(atual);
  }
  return false;
}
