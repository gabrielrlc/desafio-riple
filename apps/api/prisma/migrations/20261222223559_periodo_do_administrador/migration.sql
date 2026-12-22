-- P6: o administrador dá nome ao ciclo e o ciclo fecha inteiro.
-- Ciclos que já existem ganham a referência como nome.
ALTER TABLE "periodos_mensais" ADD COLUMN     "fechado_em" TIMESTAMPTZ,
ADD COLUMN     "fechado_por_id" UUID,
ADD COLUMN     "nome" TEXT,
ADD COLUMN     "status" "StatusPeriodo" NOT NULL DEFAULT 'ABERTO';

UPDATE "periodos_mensais" SET "nome" = "referencia" WHERE "nome" IS NULL;

ALTER TABLE "periodos_mensais" ALTER COLUMN "nome" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "periodos_mensais" ADD CONSTRAINT "periodos_mensais_fechado_por_id_fkey" FOREIGN KEY ("fechado_por_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
