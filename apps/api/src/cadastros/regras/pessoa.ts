import type { CodigoPerfil } from '../../acesso/regras/acesso.js';
import { emTexto, LIMITE, passaDe } from '../../limites.js';
import { cpfValido } from './documentos.js';

export interface PessoaNova {
  nome: string;
  email: string;
  cpf: string;
  senha: string;
  perfis: readonly CodigoPerfil[];
  unidadeId: string | null;
  fornecedorId: string | null;
}

const PERFIS_VALIDOS: readonly CodigoPerfil[] = ['ADMIN', 'GESTOR', 'ATE'];

export type PessoaEditada = Omit<PessoaNova, 'cpf' | 'senha'>;

/** CAD-01 e AC-10. Devolve as mensagens de erro; vazio = válido. */
export function validarPessoa(p: PessoaNova): string[] {
  const erros = errosDeNomeEEmail(p);
  if (!cpfValido(p.cpf ?? '')) erros.push('CPF inválido.');
  if ((p.senha ?? '').length < 6)
    erros.push('A senha inicial precisa ter ao menos 6 caracteres.');
  return [...erros, ...errosDePerfis(p)];
}

/** C1: a edição segue CAD-01 e AC-10, sem CPF nem senha, que não mudam. */
export function validarEdicaoPessoa(p: PessoaEditada): string[] {
  return [...errosDeNomeEEmail(p), ...errosDePerfis(p)];
}

function errosDeNomeEEmail(p: PessoaEditada): string[] {
  const erros: string[] = [];
  if ((p.nome ?? '').trim().length < 3)
    erros.push('O nome precisa ter ao menos 3 letras.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((p.email ?? '').trim()))
    erros.push('E-mail inválido.');
  if (passaDe(p.nome, LIMITE.nome))
    erros.push(`O nome pode ter no máximo ${emTexto(LIMITE.nome)} caracteres.`);
  if (passaDe(p.email, LIMITE.nome))
    erros.push(
      `O e-mail pode ter no máximo ${emTexto(LIMITE.nome)} caracteres.`,
    );
  return erros;
}

function errosDePerfis(p: PessoaEditada): string[] {
  const erros: string[] = [];
  const perfis = p.perfis ?? [];
  if (perfis.length === 0) erros.push('Escolha ao menos um perfil.');
  if (perfis.some((x) => !PERFIS_VALIDOS.includes(x)))
    erros.push('Perfil desconhecido.');
  if (perfis.includes('GESTOR') && !p.unidadeId)
    erros.push('Gestor precisa de unidade.');
  if (perfis.includes('ATE') && !p.fornecedorId)
    erros.push('Profissional precisa de fornecedor.');
  return erros;
}

export interface MudancaDePessoa {
  nome: string;
  /** A pessoa editada é quem está logado. */
  propria: boolean;
  perfisAntes: readonly CodigoPerfil[];
  perfisDepois: readonly CodigoPerfil[];
  fornecedorAntes: string | null;
  fornecedorDepois: string | null;
  /** Tem alocação em OS ativa ou suspensa. */
  alocadaEmOsAberta: boolean;
}

const mesmoConjunto = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** AC-04 e C1. Devolve o motivo para recusar a edição, ou null. */
export function motivoParaNaoEditarPessoa(m: MudancaDePessoa): string | null {
  if (m.propria && !mesmoConjunto(m.perfisAntes, m.perfisDepois))
    return 'Você não altera o seu próprio perfil: peça a outro administrador.';
  const perdeAte =
    m.perfisAntes.includes('ATE') && !m.perfisDepois.includes('ATE');
  const trocaFornecedor =
    m.perfisDepois.includes('ATE') && m.fornecedorAntes !== m.fornecedorDepois;
  if (m.alocadaEmOsAberta && (perdeAte || trocaFornecedor))
    return `${m.nome} está alocada em ordem de serviço. Remova a alocação antes de trocar o perfil ou o fornecedor.`;
  return null;
}

/** AC-04. O administrador não inativa a si mesmo; reativar é sempre possível. */
export function motivoParaNaoMudarSituacao(
  propria: boolean,
  ativo: boolean,
): string | null {
  return propria && !ativo ? 'Você não pode inativar a si mesmo.' : null;
}
