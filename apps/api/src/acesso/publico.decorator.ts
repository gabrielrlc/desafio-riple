import { SetMetadata } from '@nestjs/common';

export const CHAVE_PUBLICO = 'acesso:publico';

/** Libera a rota sem sessão (login, health). */
export const Publico = () => SetMetadata(CHAVE_PUBLICO, true);
