/** Formatação para exibição em pt-BR. Funções puras, sem depender do Intl do ambiente. */

/** Separa os milhares com ponto: "1000" -> "1.000". */
function milhares(digitos: string): string {
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Minutos inteiros em horas: 60000 -> "1.000h"; 450 -> "7h30"; 5 -> "0h05". */
export function formatarMinutos(minutos: number): string {
  const sinal = minutos < 0 ? '-' : '';
  const total = Math.abs(Math.trunc(minutos));
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  const h = milhares(String(horas));
  return resto === 0 ? `${sinal}${h}h` : `${sinal}${h}h${String(resto).padStart(2, '0')}`;
}

/** Dinheiro da API ("178000.00") em reais: "R$ 178.000,00". */
export function formatarReais(valor: string | number): string {
  const texto = typeof valor === 'number' ? valor.toFixed(2) : valor.trim();
  const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(texto);
  if (!m) return texto;
  const [, sinal, inteiro, decimais = ''] = m;
  const centavos = (decimais + '00').slice(0, 2);
  const parteInteira = milhares((inteiro || '0').replace(/^0+(?=\d)/, ''));
  return `${sinal}R$ ${parteInteira},${centavos}`;
}

/** Data da API ("2026-12-31") em "31/12/2026". */
export function formatarData(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** CNPJ com máscara: "11222333000181" -> "11.222.333/0001-81". Fora do tamanho, devolve como veio. */
export function formatarCnpj(cnpj: string): string {
  const d = soDigitos(cnpj);
  if (d.length !== 14) return cnpj;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/** CPF com máscara: "52998224725" -> "529.982.247-25". Fora do tamanho, devolve como veio. */
export function formatarCpf(cpf: string): string {
  const d = soDigitos(cpf);
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}
