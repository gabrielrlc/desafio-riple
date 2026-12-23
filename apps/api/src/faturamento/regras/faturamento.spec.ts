import {
  agruparFaturamento,
  emCentavos,
  emReais,
  valorDoGrupo,
} from './faturamento.js';

const apt = (
  over: Partial<{
    pessoaId: string;
    itemOsId: string;
    regulares: number;
    banco: number;
    extra: number;
    faturaveis: number;
    valorHora: string;
  }> = {},
) => ({
  pessoaId: over.pessoaId ?? 'ana',
  itemOsId: over.itemOsId ?? 'analista',
  minutosRegulares: over.regulares ?? 480,
  minutosBanco: over.banco ?? 0,
  minutosExtra: over.extra ?? 0,
  minutosFaturaveis: over.faturaveis ?? 480,
  valorHora: over.valorHora ?? '150.00',
});

describe('FAT-02 valor do grupo', () => {
  it('FAT-02: soma os minutos, multiplica pela tarifa e divide por 60', () => {
    expect(valorDoGrupo(960, emCentavos('150.00'))).toBe(240_000);
  });

  it('FAT-02: arredonda a centavos só no fim do grupo (meio centavo sobe)', () => {
    // 1 min a R$ 100,00 = 166,67 centavos
    expect(valorDoGrupo(1, emCentavos('100.00'))).toBe(167);
    // 3 min a R$ 0,10 = 0,5 centavo
    expect(valorDoGrupo(3, emCentavos('0.10'))).toBe(1);
  });

  it('FAT-02: valores em texto com duas casas, sem perder centavos', () => {
    expect(emCentavos('120.5')).toBe(12_050);
    expect(emCentavos('0.07')).toBe(7);
    expect(emReais(240_000)).toBe('2400.00');
    expect(emReais(167)).toBe('1.67');
    expect(emReais(5)).toBe('0.05');
  });
});

describe('FAT-01, FAT-02 e FAT-05 agrupar', () => {
  it('FAT-02: agrupa por pessoa e perfil, somando cada tipo de hora', () => {
    const linhas = agruparFaturamento([
      apt(),
      apt({ regulares: 480, banco: 120, extra: 60, faturaveis: 690 }),
      apt({ pessoaId: 'bruno' }),
      apt({ itemOsId: 'dev', valorHora: '120.00' }),
    ]);
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toEqual({
      pessoaId: 'ana',
      itemOsId: 'analista',
      minutosRegulares: 960,
      minutosBanco: 120,
      minutosExtra: 60,
      minutosFaturaveis: 1170,
      valorHora: '150.00',
      valor: '2925.00',
    });
  });

  it('FAT-05: o valor sai do total a faturar gravado, sem multiplicar a extra de novo', () => {
    const [linha] = agruparFaturamento([
      apt({ regulares: 480, banco: 120, extra: 60, faturaveis: 690 }),
    ]);
    // 690 min x R$ 150,00 / 60 = R$ 1.725,00 (e não 720 min)
    expect(linha.valor).toBe('1725.00');
  });

  it('FAT-02: o total é a soma dos grupos já arredondados', () => {
    const linhas = agruparFaturamento([
      apt({ faturaveis: 1, valorHora: '100.00' }),
      apt({ pessoaId: 'bruno', faturaveis: 1, valorHora: '100.00' }),
    ]);
    expect(linhas.map((l) => l.valor)).toEqual(['1.67', '1.67']);
  });

  it('FAT-01: lista vazia não gera linhas', () => {
    expect(agruparFaturamento([])).toEqual([]);
  });
});
