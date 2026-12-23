import {
  motivoParaNaoEditarPessoa,
  motivoParaNaoMudarSituacao,
  validarEdicaoPessoa,
  validarPessoa,
} from './pessoa.js';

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

describe('C1 editar pessoa', () => {
  const edicao = {
    nome: 'Maria Teste',
    email: 'maria@exemplo.dev',
    perfis: ['ATE'] as const,
    unidadeId: null,
    fornecedorId: 'f1',
  };
  const mudanca = {
    nome: 'Ana Ribeiro',
    propria: false,
    perfisAntes: ['ATE'] as const,
    perfisDepois: ['ATE'] as const,
    fornecedorAntes: 'f1',
    fornecedorDepois: 'f1',
    alocadaEmOsAberta: false,
  };

  it('C1: a edição segue CAD-01 e AC-10, sem CPF nem senha', () => {
    expect(validarEdicaoPessoa({ ...edicao, perfis: ['ATE'] })).toEqual([]);
    expect(
      validarEdicaoPessoa({ ...edicao, perfis: ['ATE'], fornecedorId: null }),
    ).toContain('Profissional precisa de fornecedor.');
    expect(
      validarEdicaoPessoa({ ...edicao, perfis: ['ATE'], email: 'x' }),
    ).toContain('E-mail inválido.');
  });

  it('AC-04: o administrador não muda os próprios perfis', () => {
    expect(
      motivoParaNaoEditarPessoa({
        ...mudanca,
        propria: true,
        perfisAntes: ['ADMIN', 'GESTOR'],
        perfisDepois: ['ADMIN'],
      }),
    ).toBe('Você não altera o seu próprio perfil: peça a outro administrador.');
    // Mesmo conjunto em outra ordem não é mudança.
    expect(
      motivoParaNaoEditarPessoa({
        ...mudanca,
        propria: true,
        perfisAntes: ['ADMIN', 'GESTOR'],
        perfisDepois: ['GESTOR', 'ADMIN'],
      }),
    ).toBeNull();
  });

  it('C1: alocada em OS aberta não troca de fornecedor nem perde o perfil Profissional', () => {
    const erro =
      'Ana Ribeiro está alocada em ordem de serviço. Remova a alocação antes de trocar o perfil ou o fornecedor.';
    const alocada = { ...mudanca, alocadaEmOsAberta: true };
    expect(
      motivoParaNaoEditarPessoa({ ...alocada, fornecedorDepois: 'f2' }),
    ).toBe(erro);
    expect(
      motivoParaNaoEditarPessoa({ ...alocada, perfisDepois: ['GESTOR'] }),
    ).toBe(erro);
    expect(motivoParaNaoEditarPessoa(alocada)).toBeNull();
    expect(
      motivoParaNaoEditarPessoa({ ...mudanca, fornecedorDepois: 'f2' }),
    ).toBeNull();
  });
});

describe('C1 inativar pessoa', () => {
  it('AC-04: o administrador não se inativa', () => {
    expect(motivoParaNaoMudarSituacao(true, false)).toBe(
      'Você não pode inativar a si mesmo.',
    );
  });

  it('C1: inativar outra pessoa e reativar são permitidos', () => {
    expect(motivoParaNaoMudarSituacao(false, false)).toBeNull();
    expect(motivoParaNaoMudarSituacao(true, true)).toBeNull();
  });
});

describe('#29 limite de tamanho', () => {
  it('#29: nome e e-mail acima de 200 caracteres são recusados', () => {
    const erros = validarEdicaoPessoa({
      nome: 'n'.repeat(201),
      email: `${'e'.repeat(200)}@exemplo.dev`,
      perfis: ['ADMIN'],
      unidadeId: null,
      fornecedorId: null,
    });
    expect(erros).toContain('O nome pode ter no máximo 200 caracteres.');
    expect(erros).toContain('O e-mail pode ter no máximo 200 caracteres.');
  });
});
