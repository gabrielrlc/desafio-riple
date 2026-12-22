import { formatarCnpj, formatarCpf, formatarData, formatarMinutos, formatarReais } from './formato';

describe('formatarMinutos', () => {
  it('horas inteiras ficam "Nh" com milhar', () => {
    expect(formatarMinutos(60_000)).toBe('1.000h');
    expect(formatarMinutos(108_000)).toBe('1.800h');
    expect(formatarMinutos(480)).toBe('8h');
    expect(formatarMinutos(0)).toBe('0h');
  });

  it('com minutos fica "7h30"', () => {
    expect(formatarMinutos(450)).toBe('7h30');
    expect(formatarMinutos(5)).toBe('0h05');
    expect(formatarMinutos(60_030)).toBe('1.000h30');
  });

  it('negativo leva o sinal', () => {
    expect(formatarMinutos(-90)).toBe('-1h30');
  });
});

describe('formatarReais', () => {
  it('formata texto da API', () => {
    expect(formatarReais('178000.00')).toBe('R$ 178.000,00');
    expect(formatarReais('90.00')).toBe('R$ 90,00');
    expect(formatarReais('1234567.5')).toBe('R$ 1.234.567,50');
    expect(formatarReais('0.00')).toBe('R$ 0,00');
  });

  it('aceita número', () => {
    expect(formatarReais(110)).toBe('R$ 110,00');
  });
});

describe('formatarData', () => {
  it('AAAA-MM-DD vira DD/MM/AAAA', () => {
    expect(formatarData('2026-12-31')).toBe('31/12/2026');
    expect(formatarData('2026-01-05T00:00:00.000Z')).toBe('05/01/2026');
  });
});

describe('máscaras de CNPJ e CPF', () => {
  it('CNPJ', () => {
    expect(formatarCnpj('11222333000181')).toBe('11.222.333/0001-81');
    expect(formatarCnpj('11.222.333/0001-81')).toBe('11.222.333/0001-81');
    expect(formatarCnpj('123')).toBe('123');
  });

  it('CPF', () => {
    expect(formatarCpf('52998224725')).toBe('529.982.247-25');
    expect(formatarCpf('123')).toBe('123');
  });
});
