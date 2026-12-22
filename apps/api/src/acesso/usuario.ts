import type { CodigoPerfil } from './regras/acesso.js';

/** Dados da pessoa com sessão, devolvidos no login e em GET /acesso/eu. */
export interface UsuarioSessao {
  id: string;
  nome: string;
  email: string;
  perfis: CodigoPerfil[];
  unidade: { id: string; nome: string; sigla: string } | null;
  fornecedor: { id: string; razaoSocial: string } | null;
}

export interface ConteudoToken {
  sub: string;
}
