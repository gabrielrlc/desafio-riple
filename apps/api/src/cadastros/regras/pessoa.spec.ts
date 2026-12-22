import { validarPessoa } from './pessoa.js';

const base = {
  nome: 'Maria Teste',
  email: 'maria@exemplo.dev',
  cpf: '52998224725',
  senha: 'segredo1',
  perfis: ['ADMIN'] as const,
  unidadeId: null,
  fornecedorId: null,
};

describe('CAD-01 e AC-10 pessoa', () => {
  it('CAD-01: pessoa completa passa', () => {
    expect(validarPessoa({ ...base, perfis: ['ADMIN'] })).toEqual([]);
  });
  it('CAD-01: nome curto, e-mail sem @ e CPF inválido são recusados', () => {
    expect(
      validarPessoa({
        ...base,
        perfis: ['ADMIN'],
        nome: 'Ma',
        email: 'maria',
        cpf: '52998224724',
      }),
    ).toEqual(
      expect.arrayContaining([
        'O nome precisa ter ao menos 3 letras.',
        'E-mail inválido.',
        'CPF inválido.',
      ]),
    );
  });
  it('CAD-01: senha com menos de 6 caracteres é recusada', () => {
    expect(
      validarPessoa({ ...base, perfis: ['ADMIN'], senha: '12345' }),
    ).toContain('A senha inicial precisa ter ao menos 6 caracteres.');
  });
  it('AC-10: sem perfil é recusado', () => {
    expect(validarPessoa({ ...base, perfis: [] })).toContain(
      'Escolha ao menos um perfil.',
    );
  });
  it('AC-10: Gestor sem unidade é recusado', () => {
    expect(validarPessoa({ ...base, perfis: ['GESTOR'] })).toContain(
      'Gestor precisa de unidade.',
    );
  });
  it('AC-10: Profissional sem fornecedor é recusado', () => {
    expect(validarPessoa({ ...base, perfis: ['ATE'] })).toContain(
      'Profissional precisa de fornecedor.',
    );
  });
  it('AC-10: Gestor com unidade e Profissional com fornecedor passam', () => {
    expect(
      validarPessoa({ ...base, perfis: ['GESTOR'], unidadeId: 'u' }),
    ).toEqual([]);
    expect(
      validarPessoa({ ...base, perfis: ['ATE'], fornecedorId: 'f' }),
    ).toEqual([]);
  });
});
