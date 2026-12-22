# 06 - Períodos e fechamento

**Issue:** #6 · **Protótipo:** https://riple-do-zero.vercel.app/prototipo/v5/index.html (Administrador, tela "Períodos")

## Objetivo

O administrador cadastra os ciclos de faturamento, fecha cada ciclo quando todas as horas dele já foram avaliadas, congelando horas e valores, e reabre um ciclo fechado quando precisa corrigir algo.

## Regras que entram

| Regra | Resumo com palavras próprias | Fonte |
|---|---|---|
| PER-01 | O período é o ciclo financeiro, cadastrado à mão, com início e fim próprios. O período de faturamento é esse ciclo aplicado a uma OS | aba Regras de negócio |
| PER-04 e P6 | Só o administrador cria, fecha e reabre (sessão de 22/12) | aba Pedidos da sessão 22/12 |
| PER-05 e D45 | Não fecha com apontamento aguardando validação. Não há etapa de "concluir faturamento" antes | aba Decisões |
| PER-08 | Fechado é imutável: não se registra, valida, edita nem desfaz nada com data dentro dele | aba Regras de negócio |
| PER-12 | Reabrir desvincula os apontamentos, apaga as linhas congeladas e volta o período a aberto | aba Regras de negócio |
| D11 | Os períodos fecham em ordem: só fecha se os anteriores estiverem fechados | aba Decisões |

## Decisões que valem aqui

- P6 (sessão de 22/12): a tela é só do administrador. O gestor deixa de ver Períodos no menu.
- D45: o fechamento acontece quando não há pendência; horas e valores congelam nesse momento.
- D12: reabrir é do administrador.

## Assumido nesta entrega (vira decisão)

- **Fechar vale para o ciclo inteiro**, de todas as OS de uma vez, como na v5. Por baixo, cada OS com horas validadas no ciclo ganha o seu período de faturamento fechado, com as linhas congeladas (PER-01).
- **Período em andamento não fecha**: enquanto o fim do ciclo não passou (fim igual ou depois de hoje), o botão não aparece. É o que a v5 faz.
- **Criar período**: nome obrigatório, fim depois do início e sem coincidir com as datas de outro período.
- **Reabrir** não exige justificativa e não guarda a versão anterior do fechamento.

## Fica de fora

- Criação automática dos períodos para cada OS (PER-02): o administrador cria o ciclo e o fechamento cria o período da OS.
- Estados "aguardando assinatura" e "faturado" (PER-03) e documentos do SEI: D8.
- Órfãos e captura entre períodos (PER-06, PER-09): D11 obriga a fechar em ordem.
- Trava de saldo e de prazo da OS no fechamento (PER-07): D45.
- Histórico de versões do fechamento (PER-10) e justificativa na reabertura (PER-11).

## Contrato da API

| Método e rota | Quem | Corpo | Resposta |
|---|---|---|---|
| `GET /api/periodos` | Admin | | lista em ordem de início, com situação, validados, pendentes, minutos e o motivo de não poder fechar |
| `POST /api/periodos` | Admin | `{ nome, inicio, fim }` | `201` período |
| `POST /api/periodos/:id/fechar` | Admin | | `200` período |
| `POST /api/periodos/:id/reabrir` | Admin | | `200` período |

Mensagens:

- "Informe o nome do período."
- "O fim do período precisa ser depois do início."
- "As datas coincidem com outro período já cadastrado."
- "N apontamento(s) aguardando validação" (não fecha)
- "Feche antes o período anterior"
- "Período em andamento"
- "O período já está fechado." / "O período já está aberto."

## Cenários

### PER-01: criar período

- **Dado** o administrador
- **Quando** cria "Janeiro/Fevereiro 2027" de 21/01/2027 a 20/02/2027
- **Então** o período aparece aberto na lista
- E nome vazio, fim antes do início ou datas que coincidem com outro período são recusados com a mensagem da lista acima

### P6: só o administrador

- **Dado** um gestor ou um profissional
- **Quando** tenta listar, criar, fechar ou reabrir período
- **Então** recebe acesso negado (403)

### PER-05: não fecha com pendência

- **Dado** um período já terminado com 1 apontamento aguardando validação
- **Então** a lista traz "1 apontamento(s) aguardando validação" e fechar é recusado com essa mensagem

### D11: fecha em ordem

- **Dado** dois períodos abertos já terminados, sem pendências
- **Quando** o administrador fecha o mais novo
- **Então** é recusado com "Feche antes o período anterior"

### Período em andamento

- **Dado** um período cujo fim é hoje ou depois
- **Então** não fecha: "Período em andamento"

### PER-08: fechar congela

- **Dado** um período terminado, sem pendência, com apontamentos validados
- **Quando** o administrador fecha
- **Então** o período fica fechado com o total de minutos; os validados ficam ligados ao período da OS; uma linha por pessoa e perfil guarda minutos e valor
- E depois disso não se registra, valida, desfaz nem edita apontamento com data no período

### PER-12: reabrir

- **Dado** um período fechado
- **Quando** o administrador reabre
- **Então** o período volta a aberto, as linhas somem, os apontamentos voltam a aparecer como validados de período aberto e a validação pode ser desfeita de novo
