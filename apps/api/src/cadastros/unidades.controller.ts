import { Controller, Get } from '@nestjs/common';
import { Perfis } from '../acesso/perfis.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Só leitura: as unidades vêm da carga inicial (cadastro fora do escopo). */
@Controller('unidades')
export class UnidadesController {
  constructor(private readonly prisma: PrismaService) {}

  @Perfis('ADMIN', 'GESTOR')
  @Get()
  listar() {
    return this.prisma.unidade.findMany({
      where: { ativa: true },
      select: { id: true, nome: true, sigla: true },
      orderBy: { nome: 'asc' },
    });
  }
}
