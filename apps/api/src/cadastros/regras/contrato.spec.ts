import {
  percentualEfetivo,
  totaisDoContrato,
  validarContrato,
} from './contrato.js';

const base = {
  numero: 'CT-002/2026',
  objeto: 'Testes',
  inicio: '2026-01-01',
  fim: '2026-12-31',
  percentualHoraExtra: null,
  fornecedorAtivo: true,
  itens: [
    {
      descricao: 'Analista de testes',
      quantidadeMinutos: 60_000,
      valorHora: '90.00',
    },
  ],
};

describe('CAD-04 contrato', () => {
  it('CAD-04: contrato completo passa', () => {
    expect(validarContrato(base)).toEqual([]);
  });
  it('CAD-04: fim antes do início é recusado', () => {
    expect(
      validarContrato({ ...base, inicio: '2026-12-31', fim: '2026-01-01' }),
    ).toContain('O fim da vigência deve ser depois do início.');
  });
  it('CAD-04: fornecedor inativo é recusado', () => {
    expect(validarContrato({ ...base, fornecedorAtivo: false })).toContain(
      'O fornecedor precisa estar ativo.',
    );
  });
  it('CAD-04: sem número, sem objeto ou sem itens é recusado', () => {
    const erros = validarContrato({
      ...base,
      numero: ' ',
      objeto: '',
      itens: [],
    });
    expect(erros).toEqual(
      expect.arrayContaining([
        'Informe o número do contrato.',
        'Informe o objeto do contrato.',
        'O contrato precisa de ao menos um perfil profissional.',
      ]),
    );
  });
  it('CAD-04: item com horas ou valor zero é recusado', () => {
    const erros = validarContrato({
      ...base,
      itens: [{ descricao: 'X', quantidadeMinutos: 0, valorHora: '0' }],
    });
    expect(erros).toEqual(
      expect.arrayContaining([
        'Perfil 1: as horas contratadas devem ser maiores que zero.',
        'Perfil 1: o valor da hora deve ser maior que zero.',
      ]),
    );
  });
  it('CAD-04: horas que não são minutos inteiros são recusadas', () => {
    expect(
      validarContrato({
        ...base,
        itens: [{ descricao: 'X', quantidadeMinutos: 10.5, valorHora: '1' }],
      }),
    ).toContain('Perfil 1: as horas contratadas devem ser maiores que zero.');
  });
});

describe('CAD-08 e D28 percentual da hora extra', () => {
  it('CAD-08: sem percentual vale 150', () => {
    expect(percentualEfetivo(null)).toBe(150);
  });
  it('CAD-08: com percentual vale o do contrato', () => {
    expect(percentualEfetivo(250)).toBe(250);
  });
  it('D28: menor que 100 é recusado', () => {
    expect(validarContrato({ ...base, percentualHoraExtra: 99 })).toContain(
      'O percentual da hora extra não pode ser menor que 100%.',
    );
  });
  it('D28: 250 é aceito (sem teto)', () => {
    expect(validarContrato({ ...base, percentualHoraExtra: 250 })).toEqual([]);
  });
});

describe('CAD-05 totais', () => {
  it('CAD-05: soma capacidade e valor dos itens', () => {
    expect(
      totaisDoContrato([
        { quantidadeMinutos: 60_000, valorHora: '90.00' },
        { quantidadeMinutos: 48_000, valorHora: '110.00' },
      ]),
    ).toEqual({ capacidadeMinutos: 108_000, valorTotal: '178000.00' });
  });
  it('CAD-05: minutos quebrados não perdem centavos', () => {
    // 90 minutos a R$ 33,33 = 1,5 x 33,33 = 49,995 -> 50,00
    expect(
      totaisDoContrato([{ quantidadeMinutos: 90, valorHora: '33.33' }])
        .valorTotal,
    ).toBe('50.00');
  });
});

describe('#29 limite de tamanho', () => {
  it('#29: número, objeto e nome do perfil têm limite', () => {
    const erros = validarContrato({
      ...base,
      numero: '1'.repeat(51),
      objeto: 'o'.repeat(1001),
      itens: [{ ...base.itens[0], descricao: 'p'.repeat(201) }],
    });
    expect(erros).toContain(
      'O número do contrato pode ter no máximo 50 caracteres.',
    );
    expect(erros).toContain('O objeto pode ter no máximo 1.000 caracteres.');
    expect(erros).toContain(
      'Perfil 1: o nome pode ter no máximo 200 caracteres.',
    );
  });
});
