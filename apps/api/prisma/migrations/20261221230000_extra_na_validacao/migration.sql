-- D24: a extra é multiplicada pelo percentual só na validação.
-- No envio grava-se o total previsto (consome saldo); percentual e
-- faturáveis ficam vazios até o gestor validar.
ALTER TABLE "apontamentos" ADD COLUMN "minutos_previstos" INTEGER NOT NULL;
ALTER TABLE "apontamentos" ALTER COLUMN "percentual_extra" DROP NOT NULL;
ALTER TABLE "apontamentos" ALTER COLUMN "minutos_faturaveis" DROP NOT NULL;

ALTER TABLE "apontamentos" DROP CONSTRAINT "apontamentos_minutos_ck";
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_minutos_ck" CHECK (
  "minutos_almoco" >= 0 AND "minutos_trabalhados" >= 0 AND "minutos_regulares" >= 0
  AND "minutos_banco" >= 0 AND "minutos_extra" >= 0 AND "minutos_previstos" >= 0
  AND ("minutos_faturaveis" IS NULL OR "minutos_faturaveis" >= 0)
);

-- Validado sempre tem percentual e faturáveis; fora disso os dois ficam vazios.
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_validacao_ck" CHECK (
  ("status" = 'VALIDADO' AND "percentual_extra" IS NOT NULL AND "minutos_faturaveis" IS NOT NULL)
  OR ("status" <> 'VALIDADO' AND "percentual_extra" IS NULL AND "minutos_faturaveis" IS NULL)
);
