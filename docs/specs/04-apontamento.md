# 04 - Apontamento de horas

**Issue:** #4 · **Protótipo:** https://riple-do-zero.vercel.app/prototipo/v4 (Profissional, telas "Registrar horas" e "Meus apontamentos")

## Objetivo

O profissional registra o dia trabalhado numa OS em que está alocado, vê na hora como as horas se dividem (regulares, banco e extra), envia para a validação e acompanha a situação. Depois de enviado, ele não altera nem exclui o apontamento: se errou, fala com a gestão, que ajusta (pedido P1 da sessão de 22/12; o ajuste pela gestão é o P5, no módulo de validação).

## Regras que entram

| Regra | Resumo | Fonte |
|---|---|---|
| AP-01 | Apontamento manual com data, OS e perfil, entrada, saída e descrição de pelo menos 10 caracteres (sem o caso "sem OS") | aba Regras de negócio |
| AP-03 | Não se aponta em data futura | aba Regras de negócio |
| AP-04 | A data está na vigência da OS, a OS está ativa e a pessoa está alocada no perfil | aba Regras de negócio |
| AP-05 | Não se cria apontamento em período fechado | aba Regras de negócio |
| AP-08 | Acima de 6h corridas, desconta 1h de almoço; exatamente 6h não desconta | aba Regras de negócio |
| AP-09 | Regulares até 8h; do excedente, até 2h vão para o banco e o resto é extra | aba Regras de negócio |
| AP-10 | Percentual da extra vem do contrato, 150% se vazio; no envio, as horas são gravadas sem multiplicar | aba Regras de negócio |
| AP-12 | Tudo em minutos inteiros; meio minuto exato arredonda para baixo | aba Regras de negócio |
| SAL-01, SAL-03 | O envio consome o saldo do perfil da OS; recusado não consome | aba Regras de negócio |

## Decisões que valem aqui

- D9: limite de 12h trabalhadas por dia, somando os apontamentos da pessoa, e sem horários sobrepostos no mesmo dia (responde AP-06 e AP-07). Apontamento recusado não conta.
- P1 (sessão de 22/12, substitui a D10): o profissional não altera nem exclui o apontamento depois de enviado. Não há correção nem reenvio pelo profissional; o recusado é final.
- D18: sem saldo, o apontamento é bloqueado com "saldo insuficiente" (sem divisão automática).
- D24 e D26: o envio grava as horas reais e a divisão sugerida; a previsão que consome o saldo (regulares + banco + extra x percentual) é calculada na hora; a multiplicação gravada só acontece na validação (módulo 5).

## Fica de fora

- Registro em tempo real, "iniciar e finalizar" (AP-02), D8.
- Apontamento sem OS (AP-13) e divisão automática (AP-14), D15 e D18.
- Edição pelo gestor (P5): feita no módulo de validação (spec 05). Transferência para outra OS (AP-15): fora.
- Excluir apontamento: o protótipo não tem.
- A segunda metade da AP-03 (se a data é hoje, a saída não passa da hora atual): o protótipo v4 só bloqueia a data futura. Fica como está no protótipo.

## Ordem das verificações

Como no protótipo, o envio para na primeira regra que falha e mostra uma mensagem só:

| Ordem | Regra | Mensagem |
|---|---|---|
| 1 | Horário (AP-08) | A saída precisa ser depois da entrada. |
| 2 | AP-03 | Não é possível registrar horas em data futura. |
| 3 | AP-01 | Descreva as atividades com pelo menos 10 caracteres. |
| 4 | AP-04 | Esta ordem de serviço não está ativa. |
| 5 | AP-04 | A data está fora da vigência da ordem de serviço. |
| 6 | Período | Não há período de faturamento para esta data. |
| 7 | AP-05 | Esta data pertence a um período já fechado. |
| 8 | D9 | Este horário coincide com outro apontamento seu no mesmo dia. |
| 9 | D9 | O total do dia ultrapassa o limite de 12 horas trabalhadas. |
| 10 | D18 | Saldo insuficiente na ordem de serviço: este registro pode consumir 8h e o saldo disponível é 4h. Procure a gestão da OS. |

Antes delas, a API confere o formato (data e horários válidos) e se a pessoa está alocada no perfil (AP-04): "Você não está alocado neste perfil da OS." Na tela isso não acontece, porque a lista só mostra os perfis em que a pessoa está alocada.

## Contrato da API

Todas as rotas exigem o perfil Profissional e tratam só os apontamentos da própria pessoa.

| Método e rota | Corpo | Resposta |
|---|---|---|
| `GET /api/apontamentos/opcoes` | | perfis em que a pessoa está alocada, em OS ativas, com o saldo e o percentual da extra |
| `GET /api/apontamentos` | | apontamentos da pessoa, do mais recente para o mais antigo |
| `POST /api/apontamentos` | `{ itemOsId, data, entrada, saida, descricao }` | `201` apontamento |

`data` no formato `AAAA-MM-DD`; `entrada` e `saida` no formato `HH:MM`. Erro de regra responde `400` com a mensagem; apontamento de outra pessoa ou inexistente, `404`.

## Cenários

### AP-08: almoço

- 8h às 17h: 9h corridas, 1h de almoço, 8h trabalhadas.
- 8h às 14h (exatamente 6h): sem almoço, 6h trabalhadas.
- 8h às 14h01: 1h de almoço, 5h01 trabalhadas.
- Saída igual ou antes da entrada: recusado.

### AP-09: divisão

- 7h às 20h: 12h trabalhadas = 8h regulares + 2h de banco + 2h extra.
- 8h às 19h: 10h trabalhadas = 8h regulares + 2h de banco + 0h extra.
- 8h às 18h: 9h trabalhadas = 8h regulares + 1h de banco.

### AP-10 e D24: previsão

- 2h de extra a 150% contam 3h na previsão; o apontamento grava 2h de extra e o percentual fica vazio até a validação.

### AP-03, AP-01, AP-04, AP-05: bloqueios

- Data depois de hoje: recusada.
- Descrição com menos de 10 caracteres, descontados os espaços das pontas: recusada.
- OS suspensa ou encerrada: recusada.
- Data fora da vigência da OS: recusada.
- Data sem ciclo de período cadastrado: recusada.
- Período da OS fechado para a data: recusado.

### D9: dia

- Horário que cruza outro apontamento da pessoa no mesmo dia: recusado. Encostar (um termina às 12h, o outro começa às 12h) é permitido.
- Soma do dia acima de 12h trabalhadas: recusada. Exatamente 12h é permitido.
- Apontamento recusado não conta para as duas regras.

### D18 e SAL-01: saldo

- Previsão maior que o saldo do perfil: recusada, com o quanto consumiria e o saldo.
- Previsão igual ao saldo: aceita.

### P1: sem alteração depois do envio

- P1: a API não tem rota para alterar nem excluir apontamento (`PUT` e `DELETE` respondem 404).

## Telas

Seguem o protótipo v4:

- **Registrar horas:** data, OS e perfil, entrada, saída e atividades; o quadro com intervalo, trabalhadas, regulares, banco, extras e o percentual do contrato muda enquanto a pessoa digita; o botão "Enviar"; o subtítulo avisa que, depois de enviadas, só a gestão pode ajustar as horas; embaixo, a tabela "Saldo disponível". Sem alocação em OS ativa, mostra "Você ainda não está alocado em nenhuma ordem de serviço ativa."
- **Meus apontamentos:** data, OS, horário, trabalhadas, faturadas (só depois da validação), situação ("Aguardando validação", "Validado", "Recusado" com "Motivo: ..."), sem botões; o subtítulo orienta a falar com a gestão para corrigir.

O quadro de cálculo da tela usa a mesma conta da API só para mostrar; quem decide é a API, que recalcula ao gravar.

## Dúvidas em aberto

- Nenhuma nova. AP-06 e AP-07 seguem a D9 (assumida, para o cliente confirmar).
