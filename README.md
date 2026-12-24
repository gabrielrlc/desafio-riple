# Desafio Riple

Reconstrução do Riple do zero: plataforma de apontamento de horas de terceirizados, ordens de serviço, esteira de aprovação e faturamento de fornecedores.

O Riple original é a referência de **produto** (o usuário consegue fazer o mesmo trabalho). Nenhum código dele é copiado ou adaptado aqui.

**Sistema publicado:** https://desafio-riple.onrender.com (dados fictícios; contas na seção [Usuários de exemplo](#usuários-de-exemplo))

**Site do projeto e protótipos:** https://riple-do-zero.vercel.app (o protótipo mais recente é a v7, que é a especificação das telas)

## O que o sistema faz

O fluxo completo, de ponta a ponta, em sete módulos:

| Módulo | Quem usa | O que faz |
|---|---|---|
| Acesso | Todos | Login com e-mail e senha (simulado, sem Keycloak) e menu por perfil |
| Cadastros | Administrador | Fornecedores, contratos (com percentual de hora extra) e pessoas, com editar e inativar pessoa |
| Ordens de serviço | Gestor e administrador | Abrir OS por horas, reservar horas por perfil, alocar e remover profissionais, filtrar a lista |
| Apontamento | Profissional | Registrar horas com divisão automática em regular, banco e extra; consultar os próprios apontamentos |
| Validação | Gestor e administrador | Abas Aguardando, Validados e Recusados com filtros; validar (um a um ou em lote), editar com justificativa, recusar com motivo, desfazer a validação e a recusa |
| Períodos | Administrador | Criar, fechar e reabrir o ciclo de faturamento; o fechamento congela horas e valores |
| Faturamento | Gestor e administrador | Prévia do período aberto e relatório congelado do período fechado, por pessoa e perfil |

Inclui os pedidos das sessões com o cliente de 22/12 (P1 a P6) e de 23/12 (P7 a P13, editar e inativar pessoas e a publicação), o visual novo em todas as telas, layout de celular e tablet, listas com rolagem e a correção das falhas achadas em testes fora do caminho feliz (issues #26 a #32). O que ficou fora (OS por pontos de função, cotas de esforço, documentos e SEI, notificações) está em [docs/PRIORIDADES.md](docs/PRIORIDADES.md) e no documento de acompanhamento.

## Stack

| Camada | Tecnologia |
|---|---|
| Front | Angular 22 (standalone, signals, Vitest) |
| Back | NestJS 12 (ESM, Vitest) |
| Banco | PostgreSQL 16 |
| Acesso a dados | Prisma 7 (driver adapter `pg`) |
| Infra local | Docker Compose (só o banco) |

### Por que PostgreSQL + Prisma

- **O domínio é relacional e transacional.** Fornecedor, contrato, ordem de serviço, perfil reservado na OS, profissional alocado, apontamento e período de faturamento se ligam por chaves estrangeiras, e as operações que importam (descontar o saldo da OS, validar um lote de horas, fechar um período) precisam de transação e de restrições no banco, não só na aplicação.
- **Horas e saldos pedem `numeric` exato.** O Postgres guarda decimal sem erro de ponto flutuante, o que evita diferença de arredondamento em soma de horas e em faturamento.
- **Mesma família do Riple original**, que roda em Postgres: facilita comparar comportamento quando uma regra for levantada.
- **Prisma** dá schema declarativo num arquivo só, migrations versionadas e tipos TypeScript gerados a partir do schema, o que encurta o caminho do modelo ao endpoint numa semana de prazo. A alternativa considerada foi TypeORM; Prisma ganhou pela tipagem das consultas e pelo fluxo de migration mais simples.

## Estrutura

```text
desafio-riple/
  apps/
    api/              NestJS
      prisma/         schema.prisma, migrations, seed.ts e seed-ampliado.ts
      src/
        acesso/       login, JWT e perfis
        cadastros/    fornecedores, contratos e pessoas
        os/           ordens de serviço, perfis e alocação
        apontamento/  registro de horas e cálculo da divisão
        validacao/    validar, editar, recusar e desfazer
        periodos/     criar, fechar e reabrir o ciclo
        faturamento/  prévia e relatório congelado
        prisma/       PrismaService (cliente único)
        health/       GET /api/health (confere o banco)
      test/           testes e2e (precisam do banco no ar)
    web/              Angular
      src/app/
        core/api/     serviços HTTP
        core/acesso/  sessão, guardas de rota e perfis
        core/ui/      componentes compartilhados (etiquetas de banco e extra)
        layout/       casca com o menu lateral
        paginas/      telas, uma pasta por rota
      proxy.conf.json /api -> http://localhost:3000
  docs/
    MODELO_DADOS.md     modelo de dados, escolhas e simplificações
    specs/              uma spec por módulo (01 a 07), escrita antes do código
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

### Usuários de exemplo

Entre com um dos usuários de exemplo, todos com a senha `riple123` (localmente e no sistema publicado):

| Usuário | Perfil |
|---|---|
| `diego.moreira@exemplo.dev` | Administrador |
| `carla.mendes@exemplo.dev` | Gestor (Gerência de Sistemas) |
| `ana.ribeiro@exemplo.dev` | Profissional (Alfa Tecnologia) |
| `bruno.castro@exemplo.dev` | Profissional (Alfa Tecnologia) |

São as mesmas pessoas do protótipo. Quem já rodou o seed antes pode rodar de novo: as contas antigas são atualizadas para as novas.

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
| `npm run lint` | Lint da API |
| `npm run test:e2e` | Testes e2e da API (precisa do banco no ar) |

## Publicação

O sistema publicado roda em um serviço só no Render, descrito em [render.yaml](render.yaml), com o banco Postgres no Neon.

- **Um endereço para tudo:** quando existe o build da tela (`apps/web/dist/web/browser`, ou a pasta em `WEB_DIST`), a API entrega os arquivos do Angular e devolve o `index.html` para qualquer GET fora de `/api`. Em desenvolvimento esse build não existe e nada muda: a tela continua no `ng serve` com o proxy.
- **Porta:** a API escuta em `PORT`, que o Render informa. Localmente vale `API_PORT`, e na falta dos dois, a porta 3000.
- **Banco:** `DATABASE_URL` aponta para o Neon, na mesma região do serviço (EUA, Virgínia), para cada consulta não atravessar o continente (D69). Ela é definida só no painel do Render. As migrações rodam na partida do serviço (`prisma migrate deploy`), porque o plano gratuito não tem etapa de pré-publicação. O seed foi carregado uma vez, só com dados fictícios.
- **Chave da sessão:** o Render gera uma `JWT_SECRET` própria. A chave de exemplo do `.env.example` nunca vai para lá.
- **Publicação automática:** cada merge na `main` dispara um build novo no Render, que só troca a versão no ar depois que `/api/health` responde.
- **Voltar aos dados de exemplo:** o Neon guarda uma cópia do banco logo depois do seed (branch `seed-limpo`); restaurar o banco publicado a partir dela desfaz o que foi alterado nos testes. Na máquina local, `npx prisma migrate reset` em `apps/api` faz o mesmo.
- **Plano gratuito:** o serviço dorme depois de um tempo sem acesso e leva cerca de um minuto para acordar no primeiro acesso.

## Como o trabalho é organizado

- **Spec por módulo** em [docs/specs/](docs/specs/README.md), escrita antes do código, citando as regras pelo código (ex.: `AP-05`).
- **TDD nas regras de domínio**: o teste vem antes e leva o código da regra no nome.
- **CI** no GitHub Actions a cada envio: lint, testes, teste com banco real e build da API e do front.
- **Board**: [Desafio Riple](https://github.com/users/gabrielrlc/projects/3), uma issue por módulo; o commit com `Closes #N` fecha a issue e move o card.
- **Regras, decisões e progresso** ficam no documento de acompanhamento do projeto, exportado para o repositório na entrega (veja abaixo).

## Documentos de entrega

| Documento | O que tem |
|---|---|
| [docs/PRIORIDADES.md](docs/PRIORIDADES.md) | O que entrou, o que ficou de fora e por quê, o fluxo da demo e cada mudança de escopo |
| [docs/REGRAS_NEGOCIO.md](docs/REGRAS_NEGOCIO.md) | As 82 regras levantadas, com a fonte e o estado de cada uma |
| [docs/USO_DO_AGENTE.md](docs/USO_DO_AGENTE.md) | O que foi pedido ao agente, o que funcionou e o que precisou de ajuste |
| [docs/MODELO_DADOS.md](docs/MODELO_DADOS.md) | O modelo de dados e as simplificações |
| [docs/specs/](docs/specs/README.md) | A spec de cada módulo |

## Simplificações

Tudo o que no Riple depende de sistema externo e aqui é simulado fica registrado no documento de acompanhamento (abas Decisões e Prioridades e escopo) e no resumo de [docs/MODELO_DADOS.md](docs/MODELO_DADOS.md#simplificações-fora-do-escopo-d8). Os cortes e o motivo de cada um estão em [docs/PRIORIDADES.md](docs/PRIORIDADES.md).
