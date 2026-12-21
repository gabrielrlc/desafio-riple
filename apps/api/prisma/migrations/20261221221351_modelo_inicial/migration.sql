-- CreateEnum
CREATE TYPE "Perfil" AS ENUM ('ADMIN', 'GESTOR', 'ATE');

-- CreateEnum
CREATE TYPE "StatusOS" AS ENUM ('ATIVA', 'SUSPENSA', 'ENCERRADA');

-- CreateEnum
CREATE TYPE "StatusApontamento" AS ENUM ('ENVIADO', 'VALIDADO', 'REJEITADO');

-- CreateEnum
CREATE TYPE "StatusPeriodo" AS ENUM ('ABERTO', 'FECHADO');

-- CreateTable
CREATE TABLE "unidades" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "sigla" TEXT NOT NULL,
    "pai_id" UUID,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pessoas" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" CHAR(11) NOT NULL,
    "email" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "perfis" "Perfil"[],
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "unidade_id" UUID,
    "fornecedor_id" UUID,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pessoas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fornecedores" (
    "id" UUID NOT NULL,
    "razao_social" TEXT NOT NULL,
    "cnpj" CHAR(14) NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fornecedores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contratos" (
    "id" UUID NOT NULL,
    "numero" TEXT NOT NULL,
    "objeto" TEXT NOT NULL,
    "fornecedor_id" UUID NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contratos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_contrato" (
    "id" UUID NOT NULL,
    "contrato_id" UUID NOT NULL,
    "descricao" TEXT NOT NULL,
    "grupo_id" UUID,
    "eh_grupo" BOOLEAN NOT NULL DEFAULT false,
    "quantidade_minutos" INTEGER,
    "valor_hora" DECIMAL(12,2),

    CONSTRAINT "itens_contrato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ordens_servico" (
    "id" UUID NOT NULL,
    "numero" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "processo_sei" TEXT,
    "contrato_id" UUID NOT NULL,
    "unidade_id" UUID NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE NOT NULL,
    "status" "StatusOS" NOT NULL DEFAULT 'ATIVA',
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ordens_servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_os" (
    "id" UUID NOT NULL,
    "ordem_servico_id" UUID NOT NULL,
    "item_contrato_id" UUID NOT NULL,
    "quantidade_minutos" INTEGER NOT NULL,
    "valor_hora" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "itens_os_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alocacoes" (
    "id" UUID NOT NULL,
    "item_os_id" UUID NOT NULL,
    "pessoa_id" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alocacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "apontamentos" (
    "id" UUID NOT NULL,
    "pessoa_id" UUID NOT NULL,
    "item_os_id" UUID NOT NULL,
    "data" DATE NOT NULL,
    "entrada_minuto" INTEGER NOT NULL,
    "saida_minuto" INTEGER NOT NULL,
    "descricao" TEXT NOT NULL,
    "minutos_almoco" INTEGER NOT NULL,
    "minutos_trabalhados" INTEGER NOT NULL,
    "minutos_regulares" INTEGER NOT NULL,
    "minutos_banco" INTEGER NOT NULL,
    "minutos_extra" INTEGER NOT NULL,
    "percentual_extra" INTEGER NOT NULL,
    "minutos_faturaveis" INTEGER NOT NULL,
    "status" "StatusApontamento" NOT NULL DEFAULT 'ENVIADO',
    "motivo_rejeicao" TEXT,
    "avaliado_por_id" UUID,
    "avaliado_em" TIMESTAMPTZ,
    "periodo_faturamento_id" UUID,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "apontamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periodos_mensais" (
    "id" UUID NOT NULL,
    "referencia" TEXT NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE NOT NULL,

    CONSTRAINT "periodos_mensais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "periodos_faturamento" (
    "id" UUID NOT NULL,
    "periodo_mensal_id" UUID NOT NULL,
    "ordem_servico_id" UUID NOT NULL,
    "status" "StatusPeriodo" NOT NULL DEFAULT 'ABERTO',
    "fechado_em" TIMESTAMPTZ,
    "fechado_por_id" UUID,
    "minutos_total" INTEGER,
    "valor_total" DECIMAL(14,2),

    CONSTRAINT "periodos_faturamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "linhas_faturamento" (
    "id" UUID NOT NULL,
    "periodo_faturamento_id" UUID NOT NULL,
    "pessoa_id" UUID NOT NULL,
    "item_os_id" UUID NOT NULL,
    "minutos_regulares" INTEGER NOT NULL,
    "minutos_banco" INTEGER NOT NULL,
    "minutos_extra" INTEGER NOT NULL,
    "minutos_faturaveis" INTEGER NOT NULL,
    "valor_hora" DECIMAL(12,2) NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "linhas_faturamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "unidades_sigla_key" ON "unidades"("sigla");

-- CreateIndex
CREATE UNIQUE INDEX "pessoas_cpf_key" ON "pessoas"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "pessoas_email_key" ON "pessoas"("email");

-- CreateIndex
CREATE UNIQUE INDEX "fornecedores_cnpj_key" ON "fornecedores"("cnpj");

-- CreateIndex
CREATE UNIQUE INDEX "contratos_numero_key" ON "contratos"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "ordens_servico_numero_key" ON "ordens_servico"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "itens_os_ordem_servico_id_item_contrato_id_key" ON "itens_os"("ordem_servico_id", "item_contrato_id");

-- CreateIndex
CREATE UNIQUE INDEX "alocacoes_item_os_id_pessoa_id_key" ON "alocacoes"("item_os_id", "pessoa_id");

-- CreateIndex
CREATE INDEX "apontamentos_pessoa_id_data_idx" ON "apontamentos"("pessoa_id", "data");

-- CreateIndex
CREATE INDEX "apontamentos_item_os_id_status_idx" ON "apontamentos"("item_os_id", "status");

-- CreateIndex
CREATE INDEX "apontamentos_periodo_faturamento_id_idx" ON "apontamentos"("periodo_faturamento_id");

-- CreateIndex
CREATE UNIQUE INDEX "periodos_mensais_referencia_key" ON "periodos_mensais"("referencia");

-- CreateIndex
CREATE UNIQUE INDEX "periodos_faturamento_periodo_mensal_id_ordem_servico_id_key" ON "periodos_faturamento"("periodo_mensal_id", "ordem_servico_id");

-- CreateIndex
CREATE UNIQUE INDEX "linhas_faturamento_periodo_faturamento_id_pessoa_id_item_os_key" ON "linhas_faturamento"("periodo_faturamento_id", "pessoa_id", "item_os_id");

-- AddForeignKey
ALTER TABLE "unidades" ADD CONSTRAINT "unidades_pai_id_fkey" FOREIGN KEY ("pai_id") REFERENCES "unidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoas" ADD CONSTRAINT "pessoas_unidade_id_fkey" FOREIGN KEY ("unidade_id") REFERENCES "unidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pessoas" ADD CONSTRAINT "pessoas_fornecedor_id_fkey" FOREIGN KEY ("fornecedor_id") REFERENCES "fornecedores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_fornecedor_id_fkey" FOREIGN KEY ("fornecedor_id") REFERENCES "fornecedores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_contrato" ADD CONSTRAINT "itens_contrato_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_contrato" ADD CONSTRAINT "itens_contrato_grupo_id_fkey" FOREIGN KEY ("grupo_id") REFERENCES "itens_contrato"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_servico" ADD CONSTRAINT "ordens_servico_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordens_servico" ADD CONSTRAINT "ordens_servico_unidade_id_fkey" FOREIGN KEY ("unidade_id") REFERENCES "unidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_os" ADD CONSTRAINT "itens_os_ordem_servico_id_fkey" FOREIGN KEY ("ordem_servico_id") REFERENCES "ordens_servico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_os" ADD CONSTRAINT "itens_os_item_contrato_id_fkey" FOREIGN KEY ("item_contrato_id") REFERENCES "itens_contrato"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alocacoes" ADD CONSTRAINT "alocacoes_item_os_id_fkey" FOREIGN KEY ("item_os_id") REFERENCES "itens_os"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alocacoes" ADD CONSTRAINT "alocacoes_pessoa_id_fkey" FOREIGN KEY ("pessoa_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_pessoa_id_fkey" FOREIGN KEY ("pessoa_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_item_os_id_fkey" FOREIGN KEY ("item_os_id") REFERENCES "itens_os"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_avaliado_por_id_fkey" FOREIGN KEY ("avaliado_por_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "apontamentos" ADD CONSTRAINT "apontamentos_periodo_faturamento_id_fkey" FOREIGN KEY ("periodo_faturamento_id") REFERENCES "periodos_faturamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "periodos_faturamento" ADD CONSTRAINT "periodos_faturamento_periodo_mensal_id_fkey" FOREIGN KEY ("periodo_mensal_id") REFERENCES "periodos_mensais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "periodos_faturamento" ADD CONSTRAINT "periodos_faturamento_ordem_servico_id_fkey" FOREIGN KEY ("ordem_servico_id") REFERENCES "ordens_servico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "periodos_faturamento" ADD CONSTRAINT "periodos_faturamento_fechado_por_id_fkey" FOREIGN KEY ("fechado_por_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "linhas_faturamento" ADD CONSTRAINT "linhas_faturamento_periodo_faturamento_id_fkey" FOREIGN KEY ("periodo_faturamento_id") REFERENCES "periodos_faturamento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "linhas_faturamento" ADD CONSTRAINT "linhas_faturamento_pessoa_id_fkey" FOREIGN KEY ("pessoa_id") REFERENCES "pessoas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "linhas_faturamento" ADD CONSTRAINT "linhas_faturamento_item_os_id_fkey" FOREIGN KEY ("item_os_id") REFERENCES "itens_os"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
