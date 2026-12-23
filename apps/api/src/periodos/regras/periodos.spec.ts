import {
  motivoParaNaoCriar,
  motivoParaNaoFechar,
  motivoParaNaoReabrir,
} from './periodos.js';

const existentes = [{ inicio: '2026-11-21', fim: '2026-12-20' }];

describe('PER-01 criar período', () => {
  it('PER-01: período com nome e datas livres é aceito', () => {
    expect(
      motivoParaNaoCriar(
        { nome: 'Dezembro/Janeiro', inicio: '2026-12-21', fim: '2027-01-20' },
        existentes,
      ),
    ).toBeNull();
  });

  it('PER-01: nome é obrigatório', () => {
    expect(
      motivoParaNaoCriar(
        { nome: '  ', inicio: '2026-12-21', fim: '2027-01-20' },
        existentes,
      ),
    ).toBe('Informe o nome do período.');
  });

  it('PER-01: o fim precisa ser depois do início', () => {
    const erro = 'O fim do período precisa ser depois do início.';
    expect(
      motivoParaNaoCriar(
        { nome: 'X', inicio: '2027-01-20', fim: '2027-01-20' },
        existentes,
      ),
    ).toBe(erro);
    expect(
      motivoParaNaoCriar(
        { nome: 'X', inicio: '2027-01-20', fim: '2027-01-10' },
        existentes,
      ),
    ).toBe(erro);
  });

  it('PER-01: datas inválidas são recusadas', () => {
    expect(
      motivoParaNaoCriar({ nome: 'X', inicio: '', fim: '2027-01-10' }, []),
    ).toBe('Informe o início e o fim do período.');
  });

  it('PER-01: as datas não podem coincidir com outro período', () => {
    const erro = 'As datas coincidem com outro período já cadastrado.';
    expect(
      motivoParaNaoCriar(
        { nome: 'X', inicio: '2026-12-20', fim: '2027-01-20' },
        existentes,
      ),
    ).toBe(erro);
    expect(
      motivoParaNaoCriar(
        { nome: 'X', inicio: '2026-11-01', fim: '2026-11-21' },
        existentes,
      ),
    ).toBe(erro);
  });
});

describe('PER-05, D11 e PER-08 fechar período', () => {
  const periodo = { status: 'ABERTO' as const, fim: '2026-12-20' };
  const livre = { pendentes: 0, anteriorAberto: false, hoje: '2026-12-22' };

  it('PER-08: período terminado, sem pendência e com os anteriores fechados fecha', () => {
    expect(motivoParaNaoFechar(periodo, livre)).toBeNull();
  });

  it('PER-05: não fecha com apontamento aguardando validação', () => {
    expect(motivoParaNaoFechar(periodo, { ...livre, pendentes: 2 })).toBe(
      '2 apontamento(s) aguardando validação',
    );
  });

  it('D11: só fecha com os períodos anteriores fechados', () => {
    expect(
      motivoParaNaoFechar(periodo, { ...livre, anteriorAberto: true }),
    ).toBe('Feche antes o período anterior');
  });

  it('PER-05: período em andamento não fecha (fim hoje ou depois)', () => {
    expect(motivoParaNaoFechar(periodo, { ...livre, hoje: '2026-12-20' })).toBe(
      'Período em andamento',
    );
  });

  it('PER-05: a pendência aparece antes da ordem e do andamento, como na v5', () => {
    expect(
      motivoParaNaoFechar(periodo, {
        pendentes: 1,
        anteriorAberto: true,
        hoje: '2026-12-01',
      }),
    ).toBe('1 apontamento(s) aguardando validação');
  });

  it('PER-08: o fechado não fecha de novo', () => {
    expect(motivoParaNaoFechar({ ...periodo, status: 'FECHADO' }, livre)).toBe(
      'O período já está fechado.',
    );
  });
});

describe('PER-12 reabrir período', () => {
  it('PER-12: só o fechado reabre', () => {
    expect(motivoParaNaoReabrir('FECHADO')).toBeNull();
    expect(motivoParaNaoReabrir('ABERTO')).toBe('O período já está aberto.');
  });
});

describe('#29 limite de tamanho', () => {
  it('#29: nome do período acima de 200 caracteres é recusado', () => {
    expect(
      motivoParaNaoCriar(
        { nome: 'p'.repeat(201), inicio: '2027-01-21', fim: '2027-02-20' },
        [],
      ),
    ).toBe('O nome do período pode ter no máximo 200 caracteres.');
  });
});
