import { BadRequestException, ConflictException } from '@nestjs/common';

/** Junta as mensagens das regras num 400 legível. */
export function recusarSeHouver(erros: string[]): void {
  if (erros.length) throw new BadRequestException(erros.join(' '));
}

/** Converte violação de unicidade do Prisma (P2002) em 409 com a mensagem dada. */
export function seDuplicado(erro: unknown, mensagem: string): never {
  if (
    typeof erro === 'object' &&
    erro !== null &&
    (erro as { code?: string }).code === 'P2002'
  ) {
    throw new ConflictException(mensagem);
  }
  throw erro;
}

export const texto = (v: unknown): string => (typeof v === 'string' ? v : '');
export const textoOuNulo = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v : null;
