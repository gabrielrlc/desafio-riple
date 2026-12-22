import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { avaliarLogin } from './regras/acesso.js';
import { conferirSenha } from './senha.js';
import type { ConteudoToken, UsuarioSessao } from './usuario.js';

// Hash qualquer só para gastar o mesmo tempo quando o e-mail não existe.
const HASH_FALSO =
  'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);

const MENSAGENS = {
  credenciais: 'E-mail ou senha inválidos.',
  desativado: 'Usuário desativado. Procure o administrador.',
} as const;

const SELECAO = {
  id: true,
  nome: true,
  email: true,
  perfis: true,
  ativo: true,
  unidade: { select: { id: true, nome: true, sigla: true } },
  fornecedor: { select: { id: true, razaoSocial: true } },
} as const;

@Injectable()
export class AcessoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async entrar(email: string, senha: string): Promise<{ token: string; usuario: UsuarioSessao }> {
    const pessoa = await this.prisma.pessoa.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } },
      select: { ...SELECAO, senhaHash: true },
    });
    const confere = await conferirSenha(senha, pessoa?.senhaHash ?? HASH_FALSO);
    const resultado = avaliarLogin(pessoa, confere);
    if (!resultado.ok) throw new UnauthorizedException(MENSAGENS[resultado.motivo]);

    const { senhaHash: _hash, ativo: _ativo, ...usuario } = pessoa!;
    const conteudo: ConteudoToken = { sub: usuario.id };
    return { token: await this.jwt.signAsync(conteudo), usuario };
  }

  /**
   * Carrega a pessoa do token a cada chamada, para a desativação (AC-08) e a
   * troca de perfis valerem na hora, sem esperar o token vencer.
   */
  async usuarioAtivo(id: string): Promise<UsuarioSessao | null> {
    const pessoa = await this.prisma.pessoa.findUnique({ where: { id }, select: SELECAO });
    if (!pessoa?.ativo) return null;
    const { ativo: _ativo, ...usuario } = pessoa;
    return usuario;
  }
}
