import type { UsuarioSessao } from '../acesso/usuario.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { unidadeNaArvore } from './regras/os.js';

/**
 * AC-05 e APR-02: o administrador vê todas as OS; o gestor, as da sua unidade e
 * das unidades abaixo dela; os demais, nenhuma.
 */
export async function osVisiveisPara(
  prisma: PrismaService,
  usuario: UsuarioSessao,
): Promise<Prisma.OrdemServicoWhereInput> {
  if (usuario.perfis.includes('ADMIN')) return {};
  const minha = usuario.unidade?.id;
  if (!usuario.perfis.includes('GESTOR') || !minha) return { id: { in: [] } };
  const unidades = await prisma.unidade.findMany({
    select: { id: true, paiId: true },
  });
  return {
    unidadeId: {
      in: unidades
        .filter((u) => unidadeNaArvore(minha, u.id, unidades))
        .map((u) => u.id),
    },
  };
}
