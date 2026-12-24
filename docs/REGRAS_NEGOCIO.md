# Regras de negócio

> Exportado em 23/12/2026 da aba **Regras de negócio** do documento de acompanhamento "Riple do zero: acompanhamento do projeto" (VolundOS), conforme a decisão D21. O documento continua sendo a fonte viva; os códigos entre parênteses (D19, AP-08, P7) são as decisões, regras e pedidos registrados lá.

82 regras do Riple em 9 módulos, levantadas em 21/12/2026 na documentação do repositório `volund-ia/riple` (branch `develop`), cada uma com a fonte. O código só foi consultado quando os documentos eram ambíguos. As regras estão escritas com palavras próprias, sem trechos de código, e nenhum dado real (nomes, números de OS, valores) foi copiado.

**Estados:** **Confirmada** (o cliente confirmou) · **Inferida** (documentada e as fontes concordam; falta a confirmação do cliente) · **Em dúvida** (as fontes se contradizem ou não são claras) · Confirmada (time técnico) (o João Pedro confirmou como o Riple funciona; o que o projeto faz com isso está na aba Decisões). "US-xxx" é uma história de usuário em `docs/user_stories/`.

## Perguntas em aberto

Em 21/12, o código do Riple respondeu duas das quatro dúvidas (consumo do saldo e banco de horas), e o João Pedro (apoio técnico) respondeu as outras duas na mesma noite (hora extra e split). Sobra uma pergunta nova, que surgiu da resposta dele: no Riple, quem decide se o excedente da jornada vira hora extra ou banco é o gestor, na validação, ou o sistema? No projeto, o sistema sugere e o gestor aceita ao validar (D24).

- [x] **Saldo:** respondida pelo João Pedro. No Riple a regra é o split em OS de horas; bloquear com "saldo insuficiente" vale como corte declarado, explicado na demo. (AP-14, D18)
- [x] **Consumo:** respondida pelo código. O saldo é consumido já no envio; o faturamento só conta os validados. (APR-07)
- [x] **Hora extra:** respondida pelo João Pedro. A extra é faturada com o percentual do contrato (sem ele, o parâmetro global de 150%); não existem os 200%. O apontamento grava as horas sem multiplicar e a multiplicação acontece quando o gestor registra a extra; o faturamento não multiplica de novo. Pela regra documentada, aprova o gestor da superintendência acima da unidade da OS; no projeto, o próprio gestor da OS aprova ao validar (D19, D24, D25). (AP-10, APR-06)
- [x] **Banco de horas:** respondida pelo código. Entra no saldo e nas horas faturadas, como hora normal. (AP-11)
- [ ] Acesso ao curso Riple para baixinhos

## Mapa do produto

### Quem usa

| Perfil | O que faz |
| --- | --- |
| Admin | Configura tudo (usuários, perfis, permissões, cadastros, parâmetros). Valida qualquer apontamento e aprova OS provisória. |
| Gestor | Responde por uma unidade e pelas unidades abaixo dela. Cuida das OS dessa árvore, valida apontamentos, fecha períodos e gera documentos. Não aponta horas. |
| Gestor superintendente | Aprova horas extras e libera apontamento sem OS. |
| Membro de unidade | Apoia o gestor: valida horas na unidade, mas não fecha período. |
| Gestor do fornecedor | Vê os profissionais da própria empresa e os apontamentos deles. |
| ATE (terceirizado) | Aponta horas nas OS em que está alocado, ou sem OS quando o projeto permite. |
| Gestor de contratos (CDGA) | Distribui cotas de esforço entre gerências e analisa pedidos de OS. |
| Fiscal da OS | Não é perfil de acesso: é a pessoa indicada na OS, que assina o termo de aceite e recebe alertas de saldo. |

A lista oficial de perfis está em dúvida (ver AC-01).

### O fluxo principal

1. **Cadastros de base:** unidades (em árvore), pessoas, clientes, ESPs (o orçamento do cliente), projetos e fornecedores.
2. **Contrato com o fornecedor:** vigência e itens (os perfis profissionais, com quantidade e valor).
3. **Opcional:** distribuição de cotas de esforço do contrato entre as gerências.
4. **Abertura da OS:** liga contrato, projeto, ESP e unidade, e reserva o valor dela no saldo da ESP.
5. **Itens da OS:** quanto de cada item do contrato a OS usa. A soma dá o valor e a capacidade da OS.
6. **Alocação:** cada ATE é vinculado a um item da OS. Isso define onde ele pode apontar.
7. **Apontamento:** o ATE registra as horas. O sistema confere vigência, alocação e saldo, e calcula horas regulares, extras e banco.
8. **Validação:** o gestor valida ou rejeita, com motivo. Hora extra pode exigir aprovação do superintendente.
9. **Fechamento:** no fim do ciclo mensal, o período de faturamento da OS é fechado e congela as horas e o valor.
10. **Documentos e faturamento:** relatório de horas, relatório do fornecedor (RST), termo de aceite e, em OS por pontos de função, termo de recebimento. Tudo é assinado no SEI e só então o faturamento é liberado.

### Glossário

| Termo | Significado |
| --- | --- |
| OS | Ordem de serviço: autoriza o fornecedor a executar o serviço. |
| OS provisória | OS registrada antes de o cliente emitir o número oficial. Precisa de aprovação para receber apontamentos. |
| Item de contrato | Perfil profissional ou serviço do contrato (por exemplo, analista pleno), com quantidade e valor. Pode ser grupo ou subitem. |
| Item da OS | Parte de um item de contrato reservada para a OS. |
| ESP | Orçamento do órgão cliente. Tem saldo, que é consumido pelas OS. |
| Saldo da OS | Capacidade da OS menos o que já foi consumido. A medida é horas ou pontos de função, conforme o tipo da OS. |
| HH / PF | Homem-hora / ponto de função: as duas medidas de consumo. |
| Período mensal | O ciclo financeiro (não é o mês do calendário). |
| Período de faturamento | O ciclo mensal aplicado a uma OS. É o que se fecha e se fatura. |
| Cota de esforço | Parte do contrato reservada para uma gerência. |
| ATE | O profissional terceirizado que aponta horas. |
| RST | Relatório de serviços técnicos, do fornecedor. |
| SEI | Sistema do governo onde os documentos são assinados. |

## Acesso e perfis

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| AC-01 | A lista de perfis não é única: as fontes falam em 4, 5, 7 ou 9 perfis, e o código tem ainda mais. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §3; US-029; US-103; `docs/PRD_Riple_Sistema_Completo.md` §2.3 | Em dúvida |
| AC-02 | Uma pessoa pode ter vários perfis e soma as permissões de todos. | US-001 RN-004; US-029 | Inferida |
| AC-03 | O acesso é dado por permissões no formato "módulo:ação", ligadas a cada perfil. O admin ajusta essa matriz sem nova versão do sistema. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §3 (RBAC); PRD DEC-002 | Inferida |
| AC-04 | Ninguém altera os próprios perfis. O admin não tira o próprio perfil de admin. Perfil removido fica inativo, não é apagado. | PRD DEC-003; US-029 RN-004 a 006 | Inferida |
| AC-05 | O gestor vê e gerencia o que pertence à sua unidade e às unidades abaixo dela. O admin vê tudo. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §3 e §4 RN-U004 | Inferida |
| AC-06 | O ATE só vê as OS em que está alocado e os próprios apontamentos. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §8; PRD §7.2 | Inferida |
| AC-07 | O gestor do fornecedor vê só a própria empresa e não valida apontamentos. Não está claro se ele participa do faturamento: um documento diz que não, o outro diz que envia o RST. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §3; PRD §6.3 | Em dúvida |
| AC-08 | Usuário desativado não entra nem aponta, mas o histórico dele continua visível. | US-001 cenário 5 | Inferida |
| AC-09 | As unidades formam uma árvore sem limite de níveis. Unidade com subunidades não pode ser excluída. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §4; `docs/UNIDADES_HIERARQUIA.md` | Inferida |
| AC-10 | Cada unidade tem um gerente (perfil gestor). Gestor e membro de unidade precisam de unidade de lotação; ATE e gestor do fornecedor precisam de fornecedor. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §4 RN-U001; US-001 RN-005/006 | Inferida |
| AC-11 | No Riple real o login é pelo gov.br, com pessoas pré-cadastradas. No projeto novo, isso será simulado com usuário e senha (regra do desafio). | PRD §6.5 | Inferida |

## Cadastros

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| CAD-01 | Pessoa: CPF obrigatório, válido e único; e-mail único; nome com pelo menos 3 caracteres. | US-001; US-027 | Inferida |
| CAD-02 | Fornecedor: razão social e CNPJ válido e único. O CNPJ não muda depois de criado. | US-025; `docs/REGRAS_NEGOCIO_COMPLETO.md` §5 | Inferida |
| CAD-03 | Fornecedor com contrato não é excluído, só inativado. Inativo não recebe contrato novo, e inativar também inativa os ATEs dele. | US-025 RN-006/007 | Inferida |
| CAD-04 | Contrato: número único, fornecedor ativo, objeto e vigência (fim depois do início). | US-048; `docs/REGRAS_NEGOCIO_COMPLETO.md` §5 | Inferida |
| CAD-05 | Valor e capacidade do contrato são a soma dos itens. Grupos de itens não entram na soma. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §5 RN-C003; US-048 | Inferida |
| CAD-06 | Contrato com OS não é excluído, só inativado. Item de contrato usado em OS não pode ser excluído. | US-048; US-049 | Inferida |
| CAD-07 | Os tipos de item de contrato variam entre as fontes (só horas e "outros", ou também PF, licença e unidade). | `docs/REGRAS_NEGOCIO_COMPLETO.md` §5; US-049; PRD §4.1 | Em dúvida |
| CAD-08 | O contrato pode ter parâmetros próprios de banco de horas (máximo por dia) e hora extra (percentual), com vigência. Sem eles, valem os parâmetros gerais. | US-050 | Inferida |
| CAD-09 | Projeto: código único, pelo menos uma ESP, todas do mesmo cliente. O projeto pode permitir apontamento sem OS. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §7 | Inferida |

## Ordem de serviço e saldo

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| OS-01 | A OS tem número único e exige contrato, projeto, processo SEI e vigência. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §8 RN-OS001/002 | Inferida |
| OS-02 | A vigência da OS precisa caber dentro da vigência do contrato. | US-067 RN-002 | Inferida |
| OS-03 | Criar a OS reserva o valor dela na ESP; cancelar devolve. Não se cria OS se a ESP não tiver saldo livre suficiente. | `docs/REGRAS_NEGOCIO_COMPLETO.md` RN-OS008 a 010 | Inferida |
| OS-04 | Não está claro se a ESP e a unidade são obrigatórias na OS. Sem unidade, só o admin enxerga a OS. | `docs/REGRAS_NEGOCIO_COMPLETO.md` RN-OS003/004 | Em dúvida |
| OS-05 | Os status da OS diferem entre documento (ativo, concluído, cancelado, suspenso) e código (ativo, encerrado, suspenso), e as transições não estão descritas. | `docs/REGRAS_NEGOCIO_COMPLETO.md` §8 | Em dúvida |
| OS-06 | Tipos de OS: por horas (HH), por pontos de função (PF) e mista (HH/PF). A mista está sendo descontinuada. | `docs/CALCULO_SALDO_OS.md` §1 | Inferida |
| OS-07 | Cada item da OS aponta para um item (não grupo) do contrato, não passa da quantidade disponível no contrato e copia o valor unitário dele. | US-068 RN-001 a 003 | Inferida |
| OS-08 | O ATE só aponta numa OS se estiver alocado em algum item dela. Pode estar em vários itens. | `docs/REGRAS_NEGOCIO_COMPLETO.md` RN-OS011; US-069 | Inferida |
| OS-09 | Quem pode ser alocado: as fontes divergem (ATEs da unidade da OS, ATEs do fornecedor do contrato, ou qualquer ATE ativo no código). | `docs/REGRAS_NEGOCIO_COMPLETO.md` RN-OS012; US-069 RN-001 | Em dúvida |
| OS-10 | OS provisória nasce sem número, precisa ser aprovada pelo admin (reprovar exige justificativa) e não recebe apontamento antes disso. Ao receber o número oficial, vira definitiva e mantém tudo. | `docs/REGRAS_NEGOCIO_COMPLETO.md` "OS Provisória" | Inferida |
| SAL-01 | Saldo de OS por horas = capacidade menos horas consumidas. Consomem: apontamentos enviados, validados e lançados por exceção. Não consomem: rascunho, em andamento e rejeitado. | `docs/CALCULO_SALDO_OS.md` §2 | Inferida |
| SAL-02 | Cada apontamento é arredondado ao minuto antes de somar. A hora consumida leva a extra já multiplicada pelo percentual depois que o gestor a registra (ver AP-10). No projeto, o enviado consome a previsão com a extra multiplicada, e o validado consome o total gravado na validação (D26). | `docs/CALCULO_SALDO_OS.md` §2 | Confirmada (time técnico) |
| SAL-03 | O saldo também é controlado por item da OS: um apontamento que estouraria o item é bloqueado. | `docs/CALCULO_SALDO_OS.md`; confirmado no código (migrations) | Inferida |
| SAL-04 | Na OS por pontos de função, o consumo é reconhecido pelo termo de aceite do período (ou, sem ele, pelo último relatório de PF aprovado). O termo não pode pedir mais que o saldo; igual ao saldo é aceito. | `docs/CALCULO_SALDO_OS.md` §3 | Inferida |
| SAL-05 | O saldo pode ficar negativo (lançamentos de exceção, redução de capacidade), e não há regra definida para esse caso. | `docs/CALCULO_SALDO_OS.md` §4 e §8; `docs/GAPS_MIGRACAO_SIGA_HORAS.md` | Em dúvida |
| SAL-06 | Alertas avisam gestor e fiscal quando o consumo da OS ou da ESP passa de certos percentuais, uma vez por percentual. Os percentuais variam entre as fontes (70, 80, 90, 95 e 100%). | `docs/REGRAS_NEGOCIO_COMPLETO.md` "Sistema de Alertas"; PRD §6.4 | Em dúvida |
| SAL-07 | Mover um apontamento para outra OS ou para "sem OS" deve recalcular na hora o saldo da OS de origem e o total do período pendente. Hoje isso falha em produção. | `docs/GAPS_MIGRACAO_SIGA_HORAS.md` gaps 2 e 3 | Inferida |

## Cotas de esforço e solicitação de OS

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| COT-01 | A cota de esforço é a parte do contrato reservada para uma gerência. Só o gestor de contratos distribui, e só uma cota ativa por contrato, termo e gerência. | `docs/REGRAS_NEGOCIO_DISTRIBUIR_COTA_GERENCIA.md` regras 1 a 5 | Inferida |
| COT-02 | A cota sai de uma "reserva de operação". O documento diz 80% da capacidade, em HH e PF separados. O código usa valor único em reais, com reserva cadastrada no termo. | mesmo documento, regra 3; migrations de cotas | Em dúvida |
| COT-03 | Encerrar uma cota é irreversível e devolve o saldo à reserva. Tudo fica em auditoria. | mesmo documento, regras 6 e 7 | Inferida |
| SOL-01 | O pedido de OS é um passo a passo: identificação, contrato e itens, objetivo, gestor e fiscal (pessoas diferentes), documentos e revisão. Só envia com o checklist completo. | `docs/REGRAS_NEGOCIO_NOVA_SOLICITACAO_OS.md` | Inferida |
| SOL-02 | O fluxo de aprovação do pedido não está claro: o código usa um analista designado, e o roadmap fala em coordenador, gerente e superintendente. | `docs/REGRAS_NEGOCIO_NOVA_SOLICITACAO_OS.md`; `docs/Roadmap_Riple_O_Que_Precisa_Ser_Feito.md`; PRD §4.2 | Em dúvida |

## Apontamento de horas

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| AP-01 | O apontamento manual tem data, OS e item (ou projeto, se for sem OS), entrada, saída e descrição de pelo menos 10 caracteres. | US-002 | Inferida |
| AP-02 | Também há o registro em tempo real: "iniciar" e "finalizar". Só uma sessão aberta por pessoa. | US-003; US-004 | Inferida |
| AP-03 | Não se aponta em data futura. Se for hoje, a saída não pode passar da hora atual. | US-002; US-003 RN-007 | Inferida |
| AP-04 | A data precisa estar na vigência da OS, a OS precisa estar ativa e a pessoa alocada no item. | US-002 RN-002/003; PRD §6.1 | Inferida |
| AP-05 | Não se cria nem edita apontamento em período fechado. | US-002 RN-001; `docs/CALCULO_HORAS.md` regra 5 | Inferida |
| AP-06 | A regra de duplicidade diverge: o código proíbe horários sobrepostos; a história de usuário proíbe dois apontamentos na mesma data e OS. | US-002 RN-008; código de validação | Em dúvida |
| AP-07 | O limite de horas por dia diverge (12h na história, 20h no parâmetro do código), e não fica claro se vale por apontamento ou pelo dia. | US-002; US-004 RN-007 | Em dúvida |
| AP-08 | Jornada acima de 6h tem desconto automático de 1h de almoço. Exemplo: das 8h às 17h dá 9h corridas e 8h trabalhadas. Exatamente 6h não tem desconto. | US-002 RN-004; US-004 RN-002; `docs/CALCULO_HORAS.md` | Inferida |
| AP-09 | Horas regulares vão até a jornada (8h por padrão). O excedente vai para o banco de horas até o limite do dia (2h por padrão), e o resto é hora extra. Exemplo: 11h dão 8h regulares, 2h de banco e 1h extra. A história de usuário diz que o banco depende de a pessoa pedir; no código atual, a ida para o banco é automática. | US-004 RN-003/005; US-005; código do cálculo do apontamento | Inferida |
| AP-10 | O percentual da extra vem do contrato; sem ele, vale o parâmetro global de 150%. Os 200% de fim de semana e feriado aparecem em documentos, mas não valem no código. No apontamento, as horas são gravadas sem multiplicar e só o percentual é guardado; a multiplicação acontece quando o gestor registra a extra, e o faturamento usa as horas já multiplicadas, sem multiplicar de novo. No projeto: D19 e D24. | `docs/REGRAS_NEGOCIO_COMPLETO.md`; US-002 RN-006; US-042 RN-011; `docs/CALCULO_HORAS.md` "De onde vem o meio minuto"; código do cálculo do apontamento e do faturamento | Confirmada (time técnico) |
| AP-11 | O banco de horas faz parte das horas gravadas no apontamento. Por isso, no código, ele consome saldo e entra no faturamento como hora normal. Uma história de usuário (US-005) diz que não entra; o código atual soma. | US-005 RN-004/009 vs US-042 RN-002; resolvido no código do cálculo do apontamento e do faturamento | Inferida (código) |
| AP-12 | Toda conta é feita em minutos inteiros. Cada apontamento vira minutos antes de somar, e meio minuto exato arredonda para baixo. Segundos são descartados. | `docs/CALCULO_HORAS.md` regras 0, 1 e 2 | Inferida |
| AP-13 | Apontamento sem OS fica no projeto, que precisa estar habilitado para isso, com pessoas autorizadas e vigência. | `docs/REGRAS_NEGOCIO_COMPLETO.md` "Apontamentos Sem OS"; US-115 | Inferida |
| AP-14 | Divisão automática (split): quando a OS não tem saldo para todas as horas, a parte que cabe fica na OS, o excedente vai para outra OS compatível (mesmo projeto, contrato e perfil, com saldo) e o que sobrar vira apontamento sem OS. A soma das partes é igual ao total original, com um só almoço. O João Pedro confirmou que essa é a regra em OS de horas. No projeto fica fora, como corte declarado: sem saldo, o apontamento é bloqueado (D18). | `docs/SPLIT_APONTAMENTOS.md` RN01 a RN04 | Confirmada (time técnico) |
| AP-15 | O gestor pode editar um apontamento validado, com período aberto e justificativa, ou transferi-lo para outra OS vigente, com a pessoa alocada e com saldo. | US-010; US-011 | Inferida |

## Aprovação

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| APR-01 | Fluxo principal: enviado, depois validado ou rejeitado. Existem outros estados (exceção, transferido, importado) cujo sentido não está documentado. | US-042; migrations | Em dúvida |
| APR-02 | O gestor valida os apontamentos da sua unidade e das unidades abaixo dela; o admin valida tudo. O gestor do fornecedor e o ATE não validam. | US-012 RN-001; `docs/REGRAS_NEGOCIO_COMPLETO.md` §3 | Inferida |
| APR-03 | Rejeitar exige motivo (pelo menos 10 caracteres) e avisa o ATE. Não está claro se ele corrige e reenvia o mesmo apontamento ou cria um novo. | US-008; código | Em dúvida |
| APR-04 | A validação pode ser desfeita enquanto o período estiver aberto, devolvendo o consumo à OS. | US-009 RN-001 | Inferida |
| APR-05 | É possível validar vários apontamentos de uma vez. | US-012 cenário 2; PRD §6.2 | Inferida |
| APR-06 | Quando: no código atual, todo apontamento com qualquer hora extra ou de banco é marcado para aprovação especial, sem o limite de 4h, e a tela de validação destaca esses casos. Quem: pela regra documentada, o gestor da superintendência ou diretoria acima da unidade da OS, não o gestor da OS; na tela o Riple grava só "gestor". No projeto, o próprio gestor da OS aprova ao validar, como simplificação declarada (D25). | `docs/APROVACAO_HORAS_EXTRAS.md` "Conceito Central"; US-002 RN-009; US-004 RN-006; código do cálculo do apontamento e da tela de validação | Confirmada (time técnico) |
| APR-07 | O saldo da OS é consumido já no envio. Contam os apontamentos enviados, validados, lançados por exceção e importados pendentes; rascunho, em andamento e rejeitado não contam, então rejeitar devolve as horas ao saldo. O faturamento, por outro lado, só soma os validados (FAT-01). | US-004 RN-010 vs `docs/REGRAS_NEGOCIO_COMPLETO.md`; resolvido no código: cálculo do saldo do item da OS e do valor do período | Inferida (código) |

## Períodos e fechamento

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| PER-01 | O período mensal é o ciclo financeiro, cadastrado à mão, com início e fim próprios. O período de faturamento é esse ciclo aplicado a uma OS. | `docs/REGRAS_FATURAMENTO.md` regra 1; PRD DEC-006 | Inferida |
| PER-02 | Uma OS ativa ganha período de faturamento para cada ciclo que se sobrepõe à vigência dela, até o ciclo atual. Nunca são criados períodos futuros. | `docs/REGRAS_FATURAMENTO.md` cenário E; US-014 | Inferida |
| PER-03 | Estados do período: aberto (pendente), fechado (validado), aguardando assinatura e faturado. | `docs/REGRAS_FATURAMENTO.md` cenários A, D e F | Em dúvida |
| PER-04 | Quem fecha é o gestor (sua unidade e abaixo) ou o admin. O membro de unidade não fecha. | US-015 cenário 3; PRD §2.3 | Inferida |
| PER-05 | Não se fecha com apontamentos ainda esperando validação. A história de usuário, porém, permite "fechar mesmo assim". | US-015 cenário 2; código (migration de fechamento) | Em dúvida |
| PER-06 | O fechamento inclui os apontamentos validados do intervalo e os validados de datas anteriores que ficaram de fora de períodos já fechados ("órfãos"). | `docs/REGRAS_FATURAMENTO.md` cenário B | Inferida |
| PER-07 | Em OS por horas, não se fecha se as horas do período passarem do saldo que ainda falta faturar na OS. | código (migration de fechamento) | Inferida |
| PER-08 | Período fechado é imutável: horas, valor e apontamentos vinculados não mudam. A única saída é reabrir. | `docs/REGRAS_FATURAMENTO.md` cenário F; `docs/CALCULO_HORAS.md` regra 5 | Inferida |
| PER-09 | Com dois períodos abertos na mesma OS, fechar o mais novo primeiro faz ele "capturar" os apontamentos do mais antigo. O sistema não impede isso. | `docs/REGRAS_FATURAMENTO.md` cenário B | Em dúvida |
| PER-10 | Cada fechamento grava uma versão congelada. Reabrir não apaga a versão; o fechamento seguinte cria uma nova. | `docs/REGRAS_FATURAMENTO.md` cenário H | Inferida |
| PER-11 | Reabertura: sem documento no SEI, o gestor reabre com justificativa. Com documento no SEI, o gestor só pede e o admin decide. Uma história de usuário mais antiga diz que só o admin reabre. | `docs/REGRAS_FATURAMENTO.md` cenários A, D e G vs US-016 | Em dúvida |
| PER-12 | Ao reabrir, os apontamentos se desvinculam, o período volta a aberto com totais zerados e os documentos gerados são descartados, com registro no histórico. | `docs/REGRAS_FATURAMENTO.md` cenários A e D | Inferida |

## Faturamento

| Nº | Regra | Fonte | Estado |
| --- | --- | --- | --- |
| FAT-01 | Só entram no faturamento apontamentos validados. | `docs/REGRAS_FATURAMENTO.md` regra 2 | Inferida |
| FAT-02 | O valor é calculado por grupo (pessoa + item do contrato + mês): somam-se os minutos, multiplica-se pela tarifa do item e só então se divide por 60, arredondando a centavos. O total é a soma dos grupos já arredondados. | `docs/CALCULO_HORAS.md` regra 4; `docs/REGRAS_FATURAMENTO.md` "Ordem das operações" | Inferida |
| FAT-03 | Apontamentos do período e órfãos do mesmo mês formam um único grupo antes de arredondar. Não está claro se o "mês" vem do início ou do fim do ciclo. | `docs/CALCULO_HORAS.md` regra 4 | Em dúvida |
| FAT-04 | Período aberto e fechado usam a mesma fórmula, então fechar não muda o valor que aparecia em aberto. | `docs/REGRAS_FATURAMENTO.md` "Pendente e fechado" | Inferida |
| FAT-05 | O valor sai do total de horas gravado em cada apontamento, não da soma de colunas separadas. Esse total já inclui a extra multiplicada, então o faturamento não multiplica de novo (ver AP-10). | `docs/REGRAS_FATURAMENTO.md` | Confirmada (time técnico) |
| FAT-06 | Esteira de documentos, sem pular etapa: horas validadas, relatório de horas, RST do fornecedor, termo de aceite, termo de recebimento (só PF), envio ao SEI, assinaturas do gestor e do fiscal, liberação ao fornecedor. Não está claro se o RST é gerado pelo sistema ou enviado pelo fornecedor. | PRD §6.3 e DEC-005; US-020 | Em dúvida |
| FAT-07 | O termo de aceite vem preenchido com o total congelado do período, mas o gestor pode editar os números. | `docs/REGRAS_FATURAMENTO.md` "Termo de Aceite" | Inferida |

## Onde está a complexidade

| Ponto | Por que é caro | Simplificação escolhida |
| --- | --- | --- |
| Divisão automática do apontamento (AP-14) | Procura de OS alternativa, posição do almoço entre as partes, casos de borda | Bloquear e avisar "saldo insuficiente", como corte declarado (D18) |
| Saldo em pontos de função e OS mista (SAL-04, OS-06) | Conversão de horas em PF, duas fórmulas convivendo, histórico de bugs | Só OS por horas (D8) |
| Órfãos e ordem de fechamento (PER-06, PER-09) | Regras nascidas de incidentes, com muitas exceções | Só fechar um período se os anteriores estiverem fechados; apontamento atrasado entra no próximo período aberto (D11) |
| Esteira de documentos e SEI (FAT-06) | Integração externa, assinaturas, desfazer em caso de falha | Fica de fora: o fluxo termina no valor a faturar do período (D8) |
| Aprovador de hora extra (APR-06) | Busca do aprovador subindo a árvore de unidades | O próprio gestor da OS aprova a extra ao validar (D25) |
| Cotas e solicitação de OS | Fluxo de aprovação ainda indefinido no próprio Riple | Fica de fora (D8) |
| Aritmética em minutos (AP-12, FAT-02) | Barata se nascer certa, cara de corrigir depois | Não simplificar: guardar tudo em minutos inteiros desde o início, com testes |

## Observações sobre as fontes

- Alguns documentos do Riple trazem nomes de pessoas reais e números de produção (OS, horas, valores). Nada disso foi usado aqui.
- O índice de `docs/REGRAS_NEGOCIO_COMPLETO.md` cita seções de faturamento e períodos que não existem no corpo do arquivo. Para esses módulos, as fontes foram `docs/REGRAS_FATURAMENTO.md` e `docs/CALCULO_HORAS.md`.
- Onde documentos antigos e recentes se contradizem, a regra ficou "Em dúvida", mesmo quando o mais recente parece certo.
- Em 21/12, o código foi consultado para as dúvidas de consumo do saldo, hora extra e banco de horas. "Inferida (código)" quer dizer que o comportamento atual do Riple está no código, mas o cliente ainda não confirmou que é isso que ele quer. Na noite de 21/12, o João Pedro respondeu sobre hora extra, aprovação da extra e split; essas regras passaram a "Confirmada (time técnico)".
