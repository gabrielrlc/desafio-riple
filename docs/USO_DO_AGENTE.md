# Uso do agente de IA

> **Fonte viva:** a aba Uso do agente do documento de acompanhamento "Riple do zero: acompanhamento do projeto" (VolundOS). Este arquivo recebe a exportação do documento na entrega, em 24/12 (decisão D21). Até lá, ele pode estar desatualizado.

O que foi pedido ao agente, o que precisou de ajuste e o que funcionou.

| Data | Pedido | O que o agente fez | Ajustes necessários | Resultado |
|---|---|---|---|---|
| 21/12/2026 | Montar a estrutura do projeto | Gerou API NestJS 12 e front Angular 22 pelas CLIs oficiais, configurou Postgres via Docker Compose e Prisma 7, criou health check com teste unitário e e2e, tela inicial que mostra o status da API, README e estes registros | Removeu o módulo de telemetria externa que o template do Nest traz por padrão (exigia conta em serviço de fora); trocou npm 10 por npm 11 por causa de um bug na resolução do Vite 8 | API responde `GET /api/health` com o banco real; testes da API (2 unit + 1 e2e) e do front (3) passando; builds ok |
