import {
  motivoParaNaoDesalocar,
  podeAlocarNoStatus,
  podeMudarStatus,
  unidadeNaArvore,
  validarAlocacao,
  validarOs,
  type OsNova,
} from './os.js';

const contrato = {
  inicio: '2026-01-01',
  fim: '2026-12-31',
  itens: [
    {
      id: 'ic1',
      descricao: 'Analista pleno',
      ehGrupo: false,
      quantidadeMinutos: 60_000,
      reservadoMinutos: 36_000,
    },
    {
      id: 'ic2',
      descricao: 'Analista sênior',
      ehGrupo: false,
      quantidadeMinutos: 48_000,
      reservadoMinutos: 0,
    },
    {
      id: 'g1',
      descricao: 'Grupo',
      ehGrupo: true,
      quantidadeMinutos: 0,
      reservadoMinutos: 0,
    },
  ],
};

const base: OsNova = {
  numero: 'OS 0002/2026',
  descricao: 'Sustentação',
  inicio: '2026-12-01',
  fim: '2026-12-31',
  itens: [{ itemContratoId: 'ic1', quantidadeMinutos: 24_000 }],
};

describe('OS-01 e OS-02 dados e vigência', () => {
  it('OS-01: OS completa passa', () => {
    expect(validarOs(base, contrato)).toEqual([]);
  });
  it('OS-01: sem número e sem descrição é recusada', () => {
    const erros = validarOs({ ...base, numero: ' ', descricao: '' }, contrato);
    expect(erros).toContain('Informe o número da OS.');
    expect(erros).toContain('Informe a descrição da OS.');
  });
  it('OS-02: fim antes do início é recusado', () => {
    expect(
      validarOs({ ...base, inicio: '2026-12-10', fim: '2026-12-09' }, contrato),
    ).toContain('O fim da vigência deve ser depois do início.');
  });
  it('OS-02: fim igual ao início vale', () => {
    expect(
      validarOs({ ...base, inicio: '2026-12-10', fim: '2026-12-10' }, contrato),
    ).toEqual([]);
  });
  it('OS-02: vigência que passa do contrato é recusada', () => {
    expect(validarOs({ ...base, fim: '2027-01-15' }, contrato)).toContain(
      'A vigência da OS precisa estar dentro da vigência do contrato.',
    );
  });
  it('OS-02: vigência que começa antes do contrato é recusada', () => {
    expect(validarOs({ ...base, inicio: '2025-12-31' }, contrato)).toContain(
      'A vigência da OS precisa estar dentro da vigência do contrato.',
    );
  });
});

describe('OS-07 itens da OS', () => {
  it('OS-07: sem itens é recusada', () => {
    expect(validarOs({ ...base, itens: [] }, contrato)).toContain(
      'Informe as horas de pelo menos um perfil.',
    );
  });
  it('OS-07: pedir exatamente o disponível passa', () => {
    expect(
      validarOs(
        {
          ...base,
          itens: [{ itemContratoId: 'ic1', quantidadeMinutos: 24_000 }],
        },
        contrato,
      ),
    ).toEqual([]);
  });
  it('OS-07: pedir mais que o disponível é recusado', () => {
    expect(
      validarOs(
        {
          ...base,
          itens: [{ itemContratoId: 'ic1', quantidadeMinutos: 24_060 }],
        },
        contrato,
      ),
    ).toContain(
      'O contrato não tem horas disponíveis suficientes para "Analista pleno".',
    );
  });
  it('OS-07: item de outro contrato é recusado', () => {
    expect(
      validarOs(
        { ...base, itens: [{ itemContratoId: 'xx', quantidadeMinutos: 60 }] },
        contrato,
      ),
    ).toContain('O perfil não pertence ao contrato da OS.');
  });
  it('OS-07: grupo de itens não pode ser usado', () => {
    expect(
      validarOs(
        { ...base, itens: [{ itemContratoId: 'g1', quantidadeMinutos: 60 }] },
        contrato,
      ),
    ).toContain('O perfil não pertence ao contrato da OS.');
  });
  it('OS-07: o mesmo item duas vezes é recusado', () => {
    expect(
      validarOs(
        {
          ...base,
          itens: [
            { itemContratoId: 'ic2', quantidadeMinutos: 60 },
            { itemContratoId: 'ic2', quantidadeMinutos: 60 },
          ],
        },
        contrato,
      ),
    ).toContain('O mesmo perfil aparece mais de uma vez.');
  });
  it('OS-07: horas zero ou quebradas são recusadas', () => {
    for (const q of [0, -60, 1.5, Number.NaN]) {
      expect(
        validarOs(
          { ...base, itens: [{ itemContratoId: 'ic2', quantidadeMinutos: q }] },
          contrato,
        ),
      ).toContain('As horas de cada perfil devem ser maiores que zero.');
    }
  });
});

describe('D14 e OS-08 alocação', () => {
  const ok = {
    perfis: ['ATE'],
    ativo: true,
    fornecedorId: 'f1',
  };
  it('D14: profissional do fornecedor do contrato pode ser alocado', () => {
    expect(validarAlocacao(ok, 'f1')).toEqual([]);
  });
  it('D14: profissional de outro fornecedor é recusado', () => {
    expect(validarAlocacao({ ...ok, fornecedorId: 'f2' }, 'f1')).toContain(
      'Só se aloca profissional do fornecedor do contrato.',
    );
  });
  it('OS-08: pessoa sem perfil Profissional é recusada', () => {
    expect(
      validarAlocacao({ ...ok, perfis: ['GESTOR'], fornecedorId: null }, 'f1'),
    ).toContain('Só se aloca pessoa com perfil Profissional.');
  });
  it('OS-08: profissional desativado é recusado', () => {
    expect(validarAlocacao({ ...ok, ativo: false }, 'f1')).toContain(
      'Profissional desativado não pode ser alocado.',
    );
  });
});

describe('D15 status da OS', () => {
  it('D15: ativa e suspensa trocam entre si', () => {
    expect(podeMudarStatus('ATIVA', 'SUSPENSA')).toBe(true);
    expect(podeMudarStatus('SUSPENSA', 'ATIVA')).toBe(true);
  });
  it('D15: ativa e suspensa podem ser encerradas', () => {
    expect(podeMudarStatus('ATIVA', 'ENCERRADA')).toBe(true);
    expect(podeMudarStatus('SUSPENSA', 'ENCERRADA')).toBe(true);
  });
  it('D15: encerrada não volta', () => {
    expect(podeMudarStatus('ENCERRADA', 'ATIVA')).toBe(false);
    expect(podeMudarStatus('ENCERRADA', 'SUSPENSA')).toBe(false);
  });
  it('D15: mudar para o mesmo status não é transição', () => {
    expect(podeMudarStatus('ATIVA', 'ATIVA')).toBe(false);
  });
  it('D39: OS ativa e suspensa recebem alocação', () => {
    expect(podeAlocarNoStatus('ATIVA')).toBe(true);
    expect(podeAlocarNoStatus('SUSPENSA')).toBe(true);
  });
  it('D39: OS encerrada não recebe alocação', () => {
    expect(podeAlocarNoStatus('ENCERRADA')).toBe(false);
  });
});

describe('P4 desalocar', () => {
  it('P4: sem apontamento aguardando validação, desaloca', () => {
    expect(motivoParaNaoDesalocar('ATIVA', 0, 'Ana Ribeiro')).toBeNull();
    expect(motivoParaNaoDesalocar('SUSPENSA', 0, 'Ana Ribeiro')).toBeNull();
  });
  it('P4: com apontamento aguardando validação, não desaloca', () => {
    expect(motivoParaNaoDesalocar('ATIVA', 2, 'Ana Ribeiro')).toBe(
      'Ana Ribeiro tem 2 apontamento(s) aguardando validação nesta OS. Valide ou recuse antes de desalocar.',
    );
  });
  it('P4: OS encerrada não muda a alocação', () => {
    expect(motivoParaNaoDesalocar('ENCERRADA', 0, 'Ana Ribeiro')).toBe(
      'OS encerrada fica só para leitura.',
    );
  });
});

describe('AC-05 árvore de unidades', () => {
  const unidades = [
    { id: 'dir', paiId: null },
    { id: 'ger', paiId: 'dir' },
    { id: 'coord', paiId: 'ger' },
    { id: 'outra', paiId: null },
  ];
  it('AC-05: a própria unidade e as de baixo fazem parte', () => {
    expect(unidadeNaArvore('ger', 'ger', unidades)).toBe(true);
    expect(unidadeNaArvore('ger', 'coord', unidades)).toBe(true);
  });
  it('AC-05: a unidade de cima e as de fora não fazem parte', () => {
    expect(unidadeNaArvore('ger', 'dir', unidades)).toBe(false);
    expect(unidadeNaArvore('ger', 'outra', unidades)).toBe(false);
  });
  it('AC-05: árvore com ciclo não trava', () => {
    const ciclo = [
      { id: 'a', paiId: 'b' },
      { id: 'b', paiId: 'a' },
    ];
    expect(unidadeNaArvore('x', 'a', ciclo)).toBe(false);
  });
});

describe('#29 limite de tamanho', () => {
  it('#29: número e descrição da OS têm limite', () => {
    const erros = validarOs(
      { ...base, numero: '1'.repeat(51), descricao: 'd'.repeat(1001) },
      contrato,
    );
    expect(erros).toContain('O número da OS pode ter no máximo 50 caracteres.');
    expect(erros).toContain(
      'A descrição da OS pode ter no máximo 1.000 caracteres.',
    );
  });
});
