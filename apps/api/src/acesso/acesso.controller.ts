import { BadRequestException, Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { AcessoService } from './acesso.service.js';
import { Publico } from './publico.decorator.js';
import { UsuarioAtual } from './usuario-atual.decorator.js';
import type { UsuarioSessao } from './usuario.js';

interface CorpoLogin {
  email?: unknown;
  senha?: unknown;
}

@Controller('acesso')
export class AcessoController {
  constructor(private readonly acesso: AcessoService) {}

  @Publico()
  @Post('login')
  @HttpCode(200)
  entrar(@Body() corpo: CorpoLogin) {
    const { email, senha } = corpo ?? {};
    if (typeof email !== 'string' || typeof senha !== 'string' || !email.trim() || !senha) {
      throw new BadRequestException('Informe e-mail e senha.');
    }
    return this.acesso.entrar(email, senha);
  }

  @Get('eu')
  eu(@UsuarioAtual() usuario: UsuarioSessao): UsuarioSessao {
    return usuario;
  }
}
