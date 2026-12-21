-- D26: a previsão do apontamento pendente é calculada na hora com o
-- percentual atual do contrato, como o saldo; não é gravada.
ALTER TABLE "apontamentos" DROP CONSTRAINT "apontamentos_minutos_ck";
ALTER TABLE "apontamentos" DROP COLUMN "minutos_previstos";
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_minutos_ck" CHECK (
  "minutos_almoco" >= 0 AND "minutos_trabalhados" >= 0 AND "minutos_regulares" >= 0
  AND "minutos_banco" >= 0 AND "minutos_extra" >= 0
  AND ("minutos_faturaveis" IS NULL OR "minutos_faturaveis" >= 0)
);

-- D28 (assumida): a extra não vale menos que a hora normal. Vazio = 150%.
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_percentual_extra_ck" CHECK (
  "percentual_hora_extra" IS NULL OR "percentual_hora_extra" >= 100
);
