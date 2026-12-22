import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { RequisicaoComUsuario } from './sessao.guard.js';

/** Injeta no controller a pessoa com sessão (preenchida pelo SessaoGuard). */
export const UsuarioAtual = createParamDecorator(
  (_dado: unknown, contexto: ExecutionContext) =>
    contexto.switchToHttp().getRequest<RequisicaoComUsuario>().usuario,
);
