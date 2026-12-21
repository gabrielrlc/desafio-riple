-- Restrições que o schema do Prisma não expressa. Elas protegem o banco
-- mesmo se uma regra escapar da camada de aplicação.

-- Vigências: fim não vem antes do início (CAD-04, OS-02, PER-01).
ALTER TABLE "contratos"        ADD CONSTRAINT "contratos_vigencia_ck"        CHECK ("fim" >= "inicio");
ALTER TABLE "ordens_servico"   ADD CONSTRAINT "ordens_servico_vigencia_ck"   CHECK ("fim" >= "inicio");
ALTER TABLE "periodos_mensais" ADD CONSTRAINT "periodos_mensais_vigencia_ck" CHECK ("fim" >= "inicio");

-- Pessoa tem pelo menos um perfil (AC-02).
ALTER TABLE "pessoas" ADD CONSTRAINT "pessoas_perfis_ck" CHECK (cardinality("perfis") >= 1);

-- Grupo de itens não tem quantidade nem valor; item comum tem os dois (CAD-05).
ALTER TABLE "itens_contrato" ADD CONSTRAINT "itens_contrato_grupo_ck" CHECK (
  ("eh_grupo" AND "quantidade_minutos" IS NULL AND "valor_hora" IS NULL)
  OR (NOT "eh_grupo" AND "quantidade_minutos" > 0 AND "valor_hora" > 0)
);

ALTER TABLE "itens_os" ADD CONSTRAINT "itens_os_quantidade_ck" CHECK ("quantidade_minutos" > 0 AND "valor_hora" > 0);

-- Apontamento: horário dentro do dia, saída depois da entrada, minutos não
-- negativos, percentual de extra válido e motivo obrigatório na rejeição
-- (AP-01, APR-03).
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_horario_ck" CHECK (
  "entrada_minuto" >= 0 AND "saida_minuto" <= 1440 AND "saida_minuto" > "entrada_minuto"
);
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_minutos_ck" CHECK (
  "minutos_almoco" >= 0 AND "minutos_trabalhados" >= 0 AND "minutos_regulares" >= 0
  AND "minutos_banco" >= 0 AND "minutos_extra" >= 0 AND "minutos_faturaveis" >= 0
);
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_percentual_ck" CHECK ("percentual_extra" >= 100);
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_rejeicao_ck" CHECK (
  "status" <> 'REJEITADO' OR "motivo_rejeicao" IS NOT NULL
);

-- Período fechado registra quando e por quem (PER-08).
ALTER TABLE "periodos_faturamento" ADD CONSTRAINT "periodos_faturamento_fechado_ck" CHECK (
  "status" <> 'FECHADO' OR ("fechado_em" IS NOT NULL AND "fechado_por_id" IS NOT NULL)
);
