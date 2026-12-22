// Dinheiro em centavos inteiros, para não perder centavo com ponto flutuante.

/** "90.00" ou "90,5" -> 9000 / 9050. Texto inválido -> NaN. */
export function paraCentavos(valor: string): number {
  const texto = String(valor).trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(texto)) return Number.NaN;
  const [inteiro, frac = ''] = texto.split('.');
  return Number(inteiro) * 100 + Number(frac.padEnd(2, '0'));
}

/** 17800000 -> "178000.00" */
export function deCentavos(centavos: number): string {
  const inteiro = Math.trunc(centavos / 100);
  const frac = String(Math.abs(centavos % 100)).padStart(2, '0');
  return `${inteiro}.${frac}`;
}
