import type { CodigoPerfil } from '../../acesso/regras/acesso.js';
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

/** CAD-01 e AC-10. Devolve as mensagens de erro; vazio = válido. */
export function validarPessoa(p: PessoaNova): string[] {
  const erros: string[] = [];
  if ((p.nome ?? '').trim().length < 3)
    erros.push('O nome precisa ter ao menos 3 letras.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((p.email ?? '').trim()))
    erros.push('E-mail inválido.');
  if (!cpfValido(p.cpf ?? '')) erros.push('CPF inválido.');
  if ((p.senha ?? '').length < 6)
    erros.push('A senha inicial precisa ter ao menos 6 caracteres.');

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
