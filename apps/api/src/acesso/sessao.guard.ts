import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { AcessoService } from './acesso.service.js';
import { CHAVE_PERFIS } from './perfis.decorator.js';
import { CHAVE_PUBLICO } from './publico.decorator.js';
import { type CodigoPerfil, temAlgumPerfil } from './regras/acesso.js';
import type { ConteudoToken, UsuarioSessao } from './usuario.js';

export type RequisicaoComUsuario = Request & { usuario?: UsuarioSessao };

/**
 * Guard global: toda rota exige sessão, salvo @Publico(). Com @Perfis(...),
 * exige também um dos perfis (AC-02).
 */
@Injectable()
export class SessaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly acesso: AcessoService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const alvos = [contexto.getHandler(), contexto.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(CHAVE_PUBLICO, alvos)) return true;

    const req = contexto.switchToHttp().getRequest<RequisicaoComUsuario>();
    const token = extrairToken(req);
    if (!token) throw new UnauthorizedException('Sessão ausente.');

    let conteudo: ConteudoToken;
    try {
      conteudo = await this.jwt.verifyAsync<ConteudoToken>(token);
    } catch {
      throw new UnauthorizedException('Sessão inválida ou vencida.');
    }

    const usuario = await this.acesso.usuarioAtivo(conteudo.sub);
    if (!usuario) throw new UnauthorizedException('Sessão inválida ou vencida.');
    req.usuario = usuario;

    const exigidos = this.reflector.getAllAndOverride<CodigoPerfil[]>(CHAVE_PERFIS, alvos) ?? [];
    if (!temAlgumPerfil(usuario.perfis, exigidos)) {
      throw new ForbiddenException('Seu perfil não tem acesso a esta função.');
    }
    return true;
  }
}

function extrairToken(req: Request): string | null {
  const [tipo, valor] = (req.headers.authorization ?? '').split(' ');
  return tipo === 'Bearer' && valor ? valor : null;
}
