import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Ip,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { AcessoService } from './acesso.service.js';
import { Publico } from './publico.decorator.js';
import { LimiteDeTentativas } from './regras/tentativas.js';
import { UsuarioAtual } from './usuario-atual.decorator.js';
import type { UsuarioSessao } from './usuario.js';

interface CorpoLogin {
  email?: unknown;
  senha?: unknown;
}

@Controller('acesso')
export class AcessoController {
  /** #32: senhas erradas seguidas por e-mail e origem. */
  private readonly tentativas = new LimiteDeTentativas();

  constructor(private readonly acesso: AcessoService) {}

  @Publico()
  @Post('login')
  @HttpCode(200)
  async entrar(@Body() corpo: CorpoLogin, @Ip() origem: string) {
    const { email, senha } = corpo ?? {};
    if (typeof email !== 'string' || typeof senha !== 'string' || !email.trim() || !senha) {
      throw new BadRequestException('Informe e-mail e senha.');
    }
    const chave = `${email.trim().toLowerCase()}|${origem}`;
    const espera = this.tentativas.esperaEmSegundos(chave);
    if (espera !== null) {
      throw new HttpException(`Muitas tentativas. Tente de novo em ${espera} segundos.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    try {
      const sessao = await this.acesso.entrar(email, senha);
      this.tentativas.limpar(chave);
      return sessao;
    } catch (e) {
      if (e instanceof UnauthorizedException) this.tentativas.registrarFalha(chave);
      throw e;
    }
  }

  @Get('eu')
  eu(@UsuarioAtual() usuario: UsuarioSessao): UsuarioSessao {
    return usuario;
  }
}
