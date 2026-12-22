import { Sessao, Usuario } from './sessao.service';

/** Dados de apoio para os testes do módulo de acesso. */
export const USUARIO_GESTOR: Usuario = {
  id: 'u1',
  nome: 'Carla Mendes',
  email: 'gestor@exemplo.dev',
  perfis: ['GESTOR'],
  unidade: { id: 'un1', nome: 'Gerência de Sistemas', sigla: 'GESIS' },
  fornecedor: null,
};

export const SESSAO_GESTOR: Sessao = { token: 'tok-123', usuario: USUARIO_GESTOR };
