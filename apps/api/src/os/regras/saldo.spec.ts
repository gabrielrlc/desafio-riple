import { consumoDoApontamento, previsaoMinutos, saldoDoItem } from './saldo.js';

describe('AP-12 e D24 previsão do apontamento enviado', () => {
  it('D24: 8h regulares, 2h de banco e 1h de extra a 150% dão 11h30', () => {
    expect(previsaoMinutos(480, 120, 60, 150)).toBe(690);
  });
  it('D24: sem extra a previsão é regulares mais banco', () => {
    expect(previsaoMinutos(480, 60, 0, 150)).toBe(540);
  });
  it('AP-12: meio minuto exato arredonda para baixo', () => {
    expect(previsaoMinutos(0, 0, 1, 150)).toBe(1);
  });
  it('AP-12: acima de meio minuto arredonda para cima', () => {
    // 7 x 1,1 = 7,7 minutos
    expect(previsaoMinutos(0, 0, 7, 110)).toBe(8);
  });
});

describe('SAL-01 consumo por situação', () => {
  const ap = {
    minutosRegulares: 480,
    minutosBanco: 120,
    minutosExtra: 60,
    minutosFaturaveis: null,
  };
  it('SAL-01: enviado consome a previsão com o percentual atual', () => {
    expect(consumoDoApontamento({ ...ap, status: 'ENVIADO' }, 150)).toBe(690);
  });
  it('SAL-01: validado consome as horas faturáveis gravadas', () => {
    expect(
      consumoDoApontamento(
        { ...ap, status: 'VALIDADO', minutosFaturaveis: 700 },
        150,
      ),
    ).toBe(700);
  });
  it('SAL-01: rejeitado não consome', () => {
    expect(consumoDoApontamento({ ...ap, status: 'REJEITADO' }, 150)).toBe(0);
  });
});

describe('SAL-03 saldo do item da OS', () => {
  it('SAL-03: 80h, um validado de 8h e um enviado de 10h deixam 62h', () => {
    const r = saldoDoItem(
      4800,
      [
        {
          status: 'VALIDADO',
          minutosRegulares: 480,
          minutosBanco: 0,
          minutosExtra: 0,
          minutosFaturaveis: 480,
        },
        {
          status: 'ENVIADO',
          minutosRegulares: 480,
          minutosBanco: 120,
          minutosExtra: 0,
          minutosFaturaveis: null,
        },
        {
          status: 'REJEITADO',
          minutosRegulares: 480,
          minutosBanco: 0,
          minutosExtra: 0,
          minutosFaturaveis: null,
        },
      ],
      150,
    );
    expect(r).toEqual({ consumidoMinutos: 1080, saldoMinutos: 3720 });
  });
  it('SAL-03: sem apontamentos o saldo é a quantidade', () => {
    expect(saldoDoItem(4800, [], 150)).toEqual({
      consumidoMinutos: 0,
      saldoMinutos: 4800,
    });
  });
});
