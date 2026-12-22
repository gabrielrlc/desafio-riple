import { SetMetadata } from '@nestjs/common';
import type { CodigoPerfil } from './regras/acesso.js';

export const CHAVE_PERFIS = 'acesso:perfis';

/** Exige ao menos um dos perfis (AC-02). Sem o decorator, basta a sessão. */
export const Perfis = (...perfis: CodigoPerfil[]) => SetMetadata(CHAVE_PERFIS, perfis);
