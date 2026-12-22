// Regras puras do módulo de acesso (spec docs/specs/01-acesso.md).
// Sem banco nem framework: recebem dados e devolvem decisão.

export type CodigoPerfil = 'ADMIN' | 'GESTOR' | 'ATE';

/**
 * AC-02: a pessoa soma o acesso de todos os perfis. Basta ter um dos perfis
 * exigidos. Lista vazia de exigidos = basta estar com sessão.
 */
export function temAlgumPerfil(
  perfisDaPessoa: readonly CodigoPerfil[],
  exigidos: readonly CodigoPerfil[],
): boolean {
  if (exigidos.length === 0) return true;
  return exigidos.some((p) => perfisDaPessoa.includes(p));
}

export type ResultadoLogin =
  | { ok: true }
  | { ok: false; motivo: 'credenciais' | 'desativado' };

/**
 * AC-11 e AC-08. E-mail inexistente e senha errada dão o mesmo motivo, para
 * não revelar quem tem cadastro. "Desativado" só aparece com a senha certa.
 */
export function avaliarLogin(
  pessoa: { ativo: boolean } | null,
  senhaConfere: boolean,
): ResultadoLogin {
  if (!pessoa || !senhaConfere) return { ok: false, motivo: 'credenciais' };
  if (!pessoa.ativo) return { ok: false, motivo: 'desativado' };
  return { ok: true };
}
