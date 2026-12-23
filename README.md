# Desafio Riple

Reconstrução do Riple do zero: plataforma de apontamento de horas de terceirizados, ordens de serviço, cotas de esforço, esteira de aprovação e faturamento de fornecedores.

O Riple original é a referência de **produto** (o usuário consegue fazer o mesmo trabalho). Nenhum código dele é copiado ou adaptado aqui.

**Site do projeto e protótipos:** https://riple-do-zero.vercel.app

## Stack

| Camada | Tecnologia |
|---|---|
| Front | Angular 22 (standalone, signals, Vitest) |
| Back | NestJS 12 (ESM, Vitest) |
| Banco | PostgreSQL 16 |
| Acesso a dados | Prisma 7 (driver adapter `pg`) |
| Infra local | Docker Compose (só o banco) |

### Por que PostgreSQL + Prisma

- **O domínio é relacional e transacional.** Fornecedor, contrato, item de contrato, ordem de serviço, colaborador, apontamento, cota e período de faturamento se ligam por chaves estrangeiras, e as operações que importam (descontar saldo de uma cota, aprovar um lote de horas, fechar um período) precisam de transação e de restrições no banco, não só na aplicação.
- **Horas e saldos pedem `numeric` exato.** O Postgres guarda decimal sem erro de ponto flutuante, o que evita diferença de arredondamento em soma de horas e em faturamento.
- **Mesma família do Riple original**, que roda em Postgres: facilita comparar comportamento quando uma regra for levantada.
- **Prisma** dá schema declarativo num arquivo só, migrations versionadas e tipos TypeScript gerados a partir do schema, o que encurta o caminho do modelo ao endpoint numa semana de prazo. A alternativa considerada foi TypeORM; Prisma ganhou pela tipagem das consultas e pelo fluxo de migration mais simples.

## Estrutura

```text
desafio-riple/
  apps/
    api/              NestJS
      prisma/         schema.prisma e migrations
      src/
        prisma/       PrismaService (cliente único)
        health/       GET /api/health (confere o banco)
      test/           testes e2e (precisam do banco no ar)
    web/              Angular
      src/app/
        core/api/     serviços HTTP
        paginas/      telas, uma pasta por rota
      proxy.conf.json /api -> http://localhost:3000
  docs/
    MODELO_DADOS.md     modelo de dados, escolhas e simplificações
    specs/              uma spec curta por módulo, escrita antes do código
    REGRAS_NEGOCIO.md   regras com fonte (exportadas do documento na entrega)
    PRIORIDADES.md      escopo e cortes (exportados do documento na entrega)
    USO_DO_AGENTE.md    uso do agente (exportado do documento na entrega)
  docker-compose.yml  Postgres local
```

## Como rodar

Pré-requisitos: Node 22.22+ (ou 24), npm 11 e Docker.

> O npm 10 tem um bug ao resolver as dependências do Vite 8 usado pela API (`Cannot read properties of null (reading 'edgesOut')`). Use npm 11 (`npm i -g npm@11`) ou `npx npm@11 install`.

```bash
npm run setup
```

```bash
npm run db:up
```

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

- Front: http://localhost:4200
- API: http://localhost:3000/api/health

Entre com um dos usuários de exemplo, todos com a senha `riple123`:

| Usuário | Perfil |
|---|---|
| `diego.moreira@exemplo.dev` | Administrador |
| `carla.mendes@exemplo.dev` | Gestor (Gerência de Sistemas) |
| `ana.ribeiro@exemplo.dev` | Profissional (Alfa Tecnologia) |
| `bruno.castro@exemplo.dev` | Profissional (Alfa Tecnologia) |

São as mesmas pessoas e os mesmos números do protótipo v4. Quem já rodou o seed antes pode rodar de novo: as contas antigas são atualizadas para as novas.

O seed também traz dados para testar com volume e em todas as situações (`apps/api/prisma/seed-ampliado.ts`): 8 fornecedores (um inativo), 10 contratos, 15 OS (ativas, suspensas, encerradas, sem saldo, quase sem saldo e sem ninguém alocado), 30 pessoas (duas inativas) e cerca de 160 apontamentos validados, recusados, ajustados pela gestão, com banco e com extra. O período Outubro/Novembro 2026 já vem fechado, e os apontamentos aguardando validação ficam no período atual, para o roteiro da demo continuar igual. Outros usuários úteis, com a mesma senha:

| Usuário | Perfil |
|---|---|
| `marcos.lima@exemplo.dev` | Gestor (Gerência de Infraestrutura) |
| `paula.nunes@exemplo.dev` | Administradora e gestora (Diretoria de Tecnologia) |
| `elisa.duarte@exemplo.dev` | Profissional (Beta Sistemas) |

Para voltar o banco ao estado do seed, rode em `apps/api`: `npx prisma migrate reset --force && npx prisma db seed`. Apaga tudo o que foi criado à mão.

> Se o seu `apps/api/.env` foi criado antes do módulo de acesso, acrescente a linha `JWT_SECRET` que está em `apps/api/.env.example`. Sem ela a API não sobe.
>
> Se o seed der `spawn tsx ENOENT`, rode `npx npm@11 --prefix apps/api install`: o `tsx` entrou nas dependências junto com o seed. O modelo de dados está explicado em [docs/MODELO_DADOS.md](docs/MODELO_DADOS.md).

## Comandos

| Comando | O que faz |
|---|---|
| `npm run setup` | Instala as dependências da raiz, da API e do front e cria `apps/api/.env` |
| `npm run db:up` / `db:down` | Sobe / derruba o Postgres |
| `npm run db:migrate` | Cria e aplica migration a partir do `schema.prisma` |
| `npm run db:seed` | Carrega os dados fictícios de exemplo (usuários com senha `riple123`) |
| `npm run dev` | API e front juntos, com recarga |
| `npm run build` | Build da API e do front |
| `npm test` | Testes unitários da API e do front |
| `npm run test:e2e` | Testes e2e da API (precisa do banco no ar) |

## Como o trabalho é organizado

- **Spec por módulo** em [docs/specs/](docs/specs/README.md), escrita antes do código, citando as regras pelo código (ex.: `AP-05`).
- **TDD nas regras de domínio**: o teste vem antes e leva o código da regra no nome.
- **CI** no GitHub Actions a cada envio: lint, testes, teste com banco real e build da API e do front.
- **Board**: [Desafio Riple](https://github.com/users/gabrielrlc/projects/3), uma issue por módulo; o commit com `Closes #N` fecha a issue e move o card.
- **Regras, decisões e progresso** ficam no documento de acompanhamento do projeto.

## Simplificações

Tudo o que no Riple depende de sistema externo e aqui é simulado fica registrado no documento de acompanhamento (abas Decisões e Prioridades e escopo) e no resumo de [docs/MODELO_DADOS.md](docs/MODELO_DADOS.md#simplificações-fora-do-escopo-d8). Na entrega, o registro vai para [docs/PRIORIDADES.md](docs/PRIORIDADES.md).
