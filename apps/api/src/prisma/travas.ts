import type { Prisma } from '../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;

/*
 * #26, #27 e #28: pedidos simultâneos se enfileiram por travas no banco, sempre
 * na mesma ordem, para não haver impasse:
 *   1. o ciclo (período mensal) das datas: em comum (FOR SHARE) para quem muda
 *      apontamento, exclusivo (FOR UPDATE) para quem fecha ou reabre o ciclo;
 *   2. os próprios apontamentos, exclusivos, por id.
 * Quem chega depois espera e só então confere a situação, já atualizada.
 */

/** Trava em comum os ciclos que contêm as datas. */
export async function travarCiclosDasDatas(
  tx: Tx,
  datas: Date[],
): Promise<void> {
  const dias = [...new Set(datas.map((d) => d.toISOString().slice(0, 10)))];
  if (!dias.length) return;
  await tx.$queryRaw`
    SELECT id FROM periodos_mensais
    WHERE EXISTS (
      SELECT 1 FROM unnest(${dias}::date[]) AS d WHERE d BETWEEN inicio AND fim
    )
    ORDER BY id
    FOR SHARE`;
}

/** Trava os ciclos e, depois, os apontamentos, para mudar a situação deles. */
export async function travarApontamentos(tx: Tx, ids: string[]): Promise<void> {
  const achados = await tx.apontamento
    .findMany({ where: { id: { in: ids } }, select: { id: true, data: true } })
    .catch(() => []);
  if (!achados.length) return;
  await travarCiclosDasDatas(
    tx,
    achados.map((a) => a.data),
  );
  const travar = achados.map((a) => a.id);
  await tx.$queryRaw`
    SELECT id FROM apontamentos WHERE id = ANY(${travar}::uuid[])
    ORDER BY id
    FOR UPDATE`;
}

/** Trava o ciclo com exclusividade, para fechar ou reabrir. */
export async function travarCiclo(tx: Tx, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM periodos_mensais WHERE id = ${id}::uuid FOR UPDATE`;
}
