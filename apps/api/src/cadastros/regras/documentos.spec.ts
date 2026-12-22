import { cnpjValido, cpfValido, soDigitos } from './documentos.js';

describe('CAD-02 CNPJ', () => {
  it('CAD-02: aceita CNPJ válido com e sem máscara', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true);
    expect(cnpjValido('11222333000181')).toBe(true);
  });
  it('CAD-02: recusa dígito verificador errado', () => {
    expect(cnpjValido('11222333000182')).toBe(false);
  });
  it('CAD-02: recusa tamanho errado e todos os dígitos iguais', () => {
    expect(cnpjValido('1122233300018')).toBe(false);
    expect(cnpjValido('11111111111111')).toBe(false);
  });
});

describe('CAD-01 CPF', () => {
  it('CAD-01: aceita CPF válido com e sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('52998224725')).toBe(true);
  });
  it('CAD-01: recusa dígito verificador errado', () => {
    expect(cpfValido('52998224724')).toBe(false);
  });
  it('CAD-01: recusa tamanho errado e todos os dígitos iguais', () => {
    expect(cpfValido('5299822472')).toBe(false);
    expect(cpfValido('00000000000')).toBe(false);
  });
  it('soDigitos tira a máscara', () => {
    expect(soDigitos('529.982.247-25')).toBe('52998224725');
  });
});
