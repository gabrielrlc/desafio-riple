# Registro de prioridades

Toda decisão de escopo (entra, sai, adia, simplifica) vira uma linha aqui.

| Data | Decisão | Motivo | Impacto |
|---|---|---|---|
| 21/12/2026 | Banco: PostgreSQL 16 + Prisma 7 | Domínio relacional e transacional; `numeric` exato para horas e saldos; justificativa completa no README | Toda persistência passa pelo `PrismaService` |
| 21/12/2026 | Monorepo simples (`apps/api`, `apps/web`) com instalações separadas, sem Nx nem workspaces | Angular e NestJS trazem versões diferentes de TypeScript e Vitest; separar evita conflito de dependência e não custa nada na semana | Comandos da raiz chamam cada app com `npm --prefix` |
| 21/12/2026 | Docker só para o banco; API e front rodam direto no Node | Recarga mais rápida no desenvolvimento | Quem roda precisa de Node e Docker |

## Simplificações (o que no Riple depende de fora e aqui é simulado)

| Item | Como é no projeto novo | Data |
|---|---|---|
| _nenhuma ainda_ | | |
