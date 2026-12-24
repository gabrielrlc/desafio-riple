# Prioridades e escopo

> Exportado em 23/12/2026 da aba **Prioridades e escopo** do documento de acompanhamento "Riple do zero: acompanhamento do projeto" (VolundOS), conforme a decisão D21. O documento continua sendo a fonte viva; os códigos entre parênteses (D19, AP-08, P7) são as decisões, regras e pedidos registrados lá.

Escopo aprovado por Gabriel em 21/12/2026, a partir do levantamento das regras de negócio, e apresentado na sessão de terça, 22/12, para validação do cliente. O foco é o caminho OS, apontamento, aprovação, fechamento e faturamento, só com OS por horas. Os códigos entre parênteses são as regras da aba Regras de negócio; a coluna Quando mostra o andamento em 23/12, véspera da entrega.

| Ordem | Módulo | Entra? | O que entra | O que fica de fora e por quê | Quando |
| --- | --- | --- | --- | --- | --- |
| 1 | Acesso e perfis | Entra reduzido | Admin, gestor e ATE, e a pessoa pode ter mais de um (D13, D35); login com e-mail e senha próprios, simulando o gov.br; sessão cai se a pessoa for desativada | Os outros perfis e o login pelo gov.br: não mudam o fluxo, e integração externa pode ser simulada (regra do desafio) | No sistema (ter) |
| 2 | Cadastros | Entra reduzido | Pessoas, fornecedor e contrato com perfis, horas, valor da hora e percentual de extra; unidades vêm da carga inicial | ESP e projeto: não mudam o fluxo da demo (D15). Editar e inativar pessoas entrou (C1); editar e inativar fornecedores e contratos ficou para depois; grupos de itens e cadastro de unidades ficaram de fora | No sistema (ter); editar e inativar pessoas (qua) |
| 3 | Ordem de serviço | Entra reduzido | OS por horas, itens, alocação, saldo por item e status ativa, suspensa e encerrada (OS-01, OS-02, OS-07, OS-08, SAL-01, SAL-03, D36) | OS por pontos de função, mista e provisória: caras, e a mista está sendo descontinuada | No sistema (ter); filtros e Nova OS no topo (qua) |
| 4 | Apontamento de horas | Entra reduzido | Manual, almoço, regulares, banco e extras, minutos inteiros, vigência, período fechado; sem saldo, bloqueia (AP-01, AP-03 a AP-05, AP-08, AP-09, AP-12) | Divisão automática (split) e registro em tempo real: caros e não essenciais. O split é a regra do Riple, e o bloqueio ficou como corte declarado, aceito pelo João Pedro (D18) | No sistema (ter) |
| 5 | Aprovação | Entra reduzido | Validar, recusar com motivo, editar com justificativa, validar em lote, desfazer e desfazer a recusa, em abas e com filtros (P5, P7 a P10); a extra é multiplicada pelo percentual do contrato ao validar (APR-02 a APR-05, D24) | Aprovador da superintendência acima da unidade: o próprio gestor da OS aprova a extra ao validar (D25). Ajuste manual da divisão entre extra e banco: entra se sobrar tempo | No sistema (ter noite); abas, filtros e desfazer recusa (qua) |
| 6 | Períodos e fechamento | Entra reduzido | Período mensal, fechar sem pendências e em ordem, período fechado imutável, só o administrador cria, fecha e reabre (P6) (PER-01, PER-04, PER-06, PER-08) | Órfãos e captura entre períodos: apontamento atrasado entra no próximo período aberto (D11, D12) | No sistema (ter noite) |
| 7 | Faturamento | Entra reduzido | Valor do período por pessoa e item, em minutos inteiros, e relatório (FAT-01, FAT-02, FAT-04) | Esteira de documentos e assinaturas no SEI: integração externa. O fluxo termina no valor a faturar | No sistema (ter noite) |
| — | Cotas e solicitação de OS | Fica de fora | — | Fluxo de aprovação indefinido no próprio Riple e fora do fluxo principal | Corte |
| — | Relatórios | Fica de fora | — | O relatório do faturamento já cobre o que a demo precisa | Corte |

## Fluxo da demo

A história que a demo final mostra, de ponta a ponta, em 5 a 7 minutos (D7):

1. O **admin** cadastra um fornecedor e um contrato com dois itens.
2. O **gestor** abre uma OS por horas e aloca dois profissionais.
3. O **ATE** aponta: das 8h às 17h (vira 8h, com o almoço descontado), um dia com hora extra e uma tentativa bloqueada por falta de saldo.
4. O **gestor** valida um apontamento e recusa outro, com motivo.
5. O **administrador** fecha o período (só ele, pedido P6).
6. O **faturamento** sai por pessoa e por item, calculado em minutos inteiros.

## Mudanças de escopo

Cada corte ou pedido novo do cliente vira uma linha, a mais recente primeiro.

| Data | Mudança | Pedida por | Motivo | Impacto no plano |
| --- | --- | --- | --- | --- |
| 23/12/2026 | Novo fornecedor e Novo contrato abrem por botão no topo, como Nova OS e Nova pessoa (D68) | Gabriel | Mesmo padrão em todas as telas de cadastro | Feito, só tela |
| 23/12/2026 | Sistema publicado no Render com o banco no Neon; o banco foi para os EUA, junto do servidor (C2, D67, D69) | Gabriel, compromisso da sessão de 23/12 | Demo final pelo endereço publicado, sem depender da máquina local | Feito; o plano gratuito dorme sem uso e leva cerca de 1 minuto para acordar |
| 23/12/2026 | Correção das sete brechas achadas em testes fora do caminho feliz (issues #26 a #32, D66) | Gabriel | Cliques ao mesmo tempo, texto sem limite e login sem limite de tentativas deixavam o sistema inconsistente ou exposto | Feito antes da publicação |
| 23/12/2026 | Editar e inativar pessoas (C1, D65); editar e inativar fornecedores e contratos ficam para depois | Gabriel, compromisso da sessão de 23/12 | Pessoa que sai do fornecedor precisa parar de entrar sem perder o histórico; fornecedor e contrato não mudam o fluxo da demo | Pessoas feito; fornecedores e contratos adiados |
| 23/12/2026 | Pedidos P7 a P13: validação em abas, validados de todos os períodos, desfazer recusa, filtros na validação e nas OS, Nova OS no topo e destaque da OS nova | Cliente, sessão de 23/12 | Uso do dia a dia da gestão; detalhes na aba Pedidos da sessão 23/12 | Feito em dois blocos; protótipo v7 (D62, D64) |
| 23/12/2026 | Visual novo em todas as telas, com celular e tablet (D55 a D57) | Gabriel | Tabelas mais fáceis de ler e uso fora do computador | Feito no protótipo v6 e no sistema |
| 23/12/2026 | Dados de exemplo com mais situações e listas longas com rolagem própria (D53, D54) | Gabriel | Testar mais casos e não deixar a página crescer sem fim | Feito |
| 22/12/2026 | Pedidos P1 a P6: profissional não edita enviado, fornecedores e contratos em telas separadas, administrador vê todas as telas de gestão, remover profissional da OS, gestor edita e recusa, períodos só do administrador | Cliente, sessão de 22/12 | Detalhes na aba Pedidos da sessão 22/12 | Feito em quatro blocos; protótipo v5 |
| 22/12/2026 | O administrador não lança horas em nome do profissional; o período só fecha sem apontamento aguardando validação (D45, D46) | João Pedro | Resposta às perguntas da sessão | Sem custo; o lançamento entra se o cliente pedir |
| 22/12/2026 | Na OS entram descrição, processo SEI, botões de status e "Alocar" depois da abertura; o protótipo v4 recebeu o mesmo (D36) | Gabriel | Sem eles não dá para alocar alguém numa OS já aberta nem encerrá-la | Já feito no módulo de OS |
| 22/12/2026 | Tela Pessoas no administrador, com CPF, senha inicial e um ou mais perfis | Gabriel | Sem cadastro de pessoas não há como alocar alguém de um fornecedor novo | Já feito no módulo de cadastros; editar e inativar ficam para depois |
| 21/12/2026 | Hora extra com o percentual do contrato, multiplicada na validação; sem os 200%; o gestor da OS aprova a extra | João Pedro e Gabriel | Resposta do time técnico (D19, D24, D25) | Um campo a mais no contrato; a multiplicação muda de lugar, sem custo extra |
| 21/12/2026 | Escopo inicial: entram 7 módulos, a maioria reduzida; cotas, solicitação de OS e relatórios ficam de fora | Gabriel | Três dias e meio de trabalho; a avaliação olha o fluxo de ponta a ponta e a qualidade dos cortes | Plano base para a sessão de terça |
