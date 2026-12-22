import { HttpErrorResponse } from '@angular/common/http';

export const ERRO_REDE = 'Não foi possível conectar à API.';

/** Texto para o usuário: o `message` da API (400/409 etc.) ou o aviso de falha de conexão. */
export function mensagemDeErro(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    const msg = (e.error as { message?: unknown } | null)?.message;
    if (typeof msg === 'string' && msg) return msg;
    if (Array.isArray(msg) && typeof msg[0] === 'string') return msg[0];
  }
  return ERRO_REDE;
}

export interface Aviso {
  tipo: 'ok' | 'err';
  texto: string;
}
