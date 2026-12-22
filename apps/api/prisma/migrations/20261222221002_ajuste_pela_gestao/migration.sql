-- AlterTable
ALTER TABLE "apontamentos" ADD COLUMN     "ajustado_em" TIMESTAMPTZ,
ADD COLUMN     "ajustado_por_id" UUID,
ADD COLUMN     "justificativa_ajuste" TEXT;

-- AddForeignKey
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_ajustado_por_id_fkey" FOREIGN KEY ("ajustado_por_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
