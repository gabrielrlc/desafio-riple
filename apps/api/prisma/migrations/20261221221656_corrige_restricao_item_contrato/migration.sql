-- Corrige itens_contrato_grupo_ck: com quantidade ou valor nulos, a
-- comparação "> 0" dá NULL e o CHECK deixava passar um item comum sem
-- quantidade. Agora a presença dos campos é exigida explicitamente (CAD-05).
ALTER TABLE "itens_contrato" DROP CONSTRAINT IF EXISTS "itens_contrato_grupo_ck";
ALTER TABLE "itens_contrato" ADD CONSTRAINT "itens_contrato_grupo_ck" CHECK (
  ("eh_grupo" AND "quantidade_minutos" IS NULL AND "valor_hora" IS NULL)
  OR (
    NOT "eh_grupo"
    AND "quantidade_minutos" IS NOT NULL AND "quantidade_minutos" > 0
    AND "valor_hora" IS NOT NULL AND "valor_hora" > 0
  )
);
