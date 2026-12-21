# AGENTS.md

Orientação para agentes de IA neste repositório.

## Regras do desafio

- Projeto feito do zero. Nunca copie nem adapte código do Riple original; ele serve só para entender regra de negócio, descrita com palavras próprias, com a fonte, na aba Regras de negócio de o documento de acompanhamento ("Riple do zero: acompanhamento do projeto", no VolundOS).
- Stack fixa: Angular (`apps/web`) e NestJS (`apps/api`), PostgreSQL + Prisma.
- Não invente regra de negócio. Sem fonte, vira dúvida em aberto.
- Sem dado real (CPF, nome, horas, lotação), senha ou token no repositório.
- Decisão (de escopo, regra ou técnica) vira linha na aba Decisões do documento de acompanhamento. Releia a aba antes de numerar: use o maior número + 1. Os arquivos `docs/REGRAS_NEGOCIO.md`, `docs/PRIORIDADES.md` e `docs/USO_DO_AGENTE.md` só recebem a exportação do documento na entrega (decisão D21).

## Convenções

- Domínio em português (`apontamento`, `ordem_servico`, `fornecedor`, `faturamento`).
- API com prefixo `/api`; o front chama caminhos relativos e o `proxy.conf.json` encaminha em desenvolvimento.
- Um único `PrismaService` (global). Horas e valores em `Decimal`/`numeric`, nunca `Float`.
- Todo módulo começa por uma spec curta em `docs/specs/` (modelo e fluxo em `docs/specs/README.md`).
- TDD nas regras de domínio: função pura em `apps/api/src/<modulo>/regras/`, teste escrito antes, com o código da regra no nome (`AP-05: ...`). Telas e cadastros: teste depois.
- Toda feature entra com teste: unitário ao lado do código (`*.spec.ts`), e2e da API em `apps/api/test/`.
- Commit que conclui um módulo leva `Closes #N` (issue do módulo no board).
- Cada app tem o próprio `AGENTS.md` com as notas da versão do framework.

## Verificação

```bash
npm test && npm run test:e2e && npm run build
```
