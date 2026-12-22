// Validação de CPF e CNPJ pelo dígito verificador (CAD-01, CAD-02).

export function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

function digitoVerificador(digitos: number[], pesos: number[]): number {
  const soma = digitos.reduce((acc, d, i) => acc + d * pesos[i], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

function todosIguais(digitos: string): boolean {
  return /^(\d)\1+$/.test(digitos);
}

export function cpfValido(valor: string): boolean {
  const s = soDigitos(valor);
  if (s.length !== 11 || todosIguais(s)) return false;
  const d = s.split('').map(Number);
  const d1 = digitoVerificador(d.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digitoVerificador(
    d.slice(0, 10),
    [11, 10, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  return d1 === d[9] && d2 === d[10];
}

export function cnpjValido(valor: string): boolean {
  const s = soDigitos(valor);
  if (s.length !== 14 || todosIguais(s)) return false;
  const d = s.split('').map(Number);
  const d1 = digitoVerificador(
    d.slice(0, 12),
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  const d2 = digitoVerificador(
    d.slice(0, 13),
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  );
  return d1 === d[12] && d2 === d[13];
}
