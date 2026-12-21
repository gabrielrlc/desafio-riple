import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt) as (
  senha: string,
  sal: Buffer,
  tamanho: number,
) => Promise<Buffer>;

const TAMANHO_CHAVE = 64;

/**
 * Gera o hash da senha no formato `scrypt$<sal>$<chave>` (hex).
 * Login simulado (AC-11): sem dependência externa, só node:crypto.
 */
export async function gerarHashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const chave = await scryptAsync(senha, sal, TAMANHO_CHAVE);
  return `scrypt$${sal.toString('hex')}$${chave.toString('hex')}`;
}

/** Confere a senha contra o hash, em tempo constante. */
export async function conferirSenha(senha: string, hash: string): Promise<boolean> {
  const [algoritmo, salHex, chaveHex] = hash.split('$');
  if (algoritmo !== 'scrypt' || !salHex || !chaveHex) return false;
  const esperada = Buffer.from(chaveHex, 'hex');
  const obtida = await scryptAsync(senha, Buffer.from(salHex, 'hex'), esperada.length);
  return esperada.length === obtida.length && timingSafeEqual(esperada, obtida);
}
