import { calcularMinutos, paraMinutos } from './calculo.js';

const h = (horas: number, minutos = 0) => horas * 60 + minutos;

describe('horário HH:MM', () => {
  it('AP-12: converte para minutos desde 00:00', () => {
    expect(paraMinutos('08:00')).toBe(480);
    expect(paraMinutos('17:45')).toBe(1065);
    expect(paraMinutos('00:00')).toBe(0);
  });

  it('AP-12: recusa formato ou hora inválidos', () => {
    expect(paraMinutos('8:00')).toBeNull();
    expect(paraMinutos('24:00')).toBeNull();
    expect(paraMinutos('10:60')).toBeNull();
    expect(paraMinutos('')).toBeNull();
  });
});

describe('AP-08 almoço', () => {
  it('AP-08: 8h às 17h dá 1h de almoço e 8h trabalhadas', () => {
    const c = calcularMinutos(h(8), h(17));
    expect(c).toMatchObject({ almoco: 60, trabalhados: h(8) });
  });

  it('AP-08: exatamente 6h não desconta almoço', () => {
    expect(calcularMinutos(h(8), h(14))).toMatchObject({
      almoco: 0,
      trabalhados: h(6),
    });
  });

  it('AP-08: um minuto acima de 6h desconta 1h', () => {
    expect(calcularMinutos(h(8), h(14, 1))).toMatchObject({
      almoco: 60,
      trabalhados: h(5, 1),
    });
  });

  it('AP-08: saída igual ou antes da entrada é recusada', () => {
    expect(calcularMinutos(h(9), h(9))).toBeNull();
    expect(calcularMinutos(h(17), h(8))).toBeNull();
  });
});

describe('AP-09 divisão das horas', () => {
  it('AP-09: 7h às 20h = 8h regulares, 2h de banco e 2h extra', () => {
    expect(calcularMinutos(h(7), h(20))).toEqual({
      almoco: 60,
      trabalhados: h(12),
      regulares: h(8),
      banco: h(2),
      extra: h(2),
    });
  });

  it('AP-09: 8h às 19h = 8h regulares e 2h de banco, sem extra', () => {
    expect(calcularMinutos(h(8), h(19))).toMatchObject({
      regulares: h(8),
      banco: h(2),
      extra: 0,
    });
  });

  it('AP-09: 8h às 18h = 8h regulares e 1h de banco', () => {
    expect(calcularMinutos(h(8), h(18))).toMatchObject({
      regulares: h(8),
      banco: h(1),
      extra: 0,
    });
  });

  it('AP-09: dia curto fica todo em regulares', () => {
    expect(calcularMinutos(h(8), h(12))).toMatchObject({
      regulares: h(4),
      banco: 0,
      extra: 0,
    });
  });
});
