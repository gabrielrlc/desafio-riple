# 05 - Aprovação (validação de horas)

**Issue:** #5 · **Protótipo:** https://riple-do-zero.vercel.app/prototipo/v5/index.html (Gestor ou Administrador, tela "Validação de horas")

## Objetivo

A gestão confere as horas enviadas pelos profissionais das OS que ela gerencia: valida (uma a uma ou em lote), ajusta um apontamento com justificativa, recusa com motivo e desfaz uma validação enquanto o período está aberto.

## Regras que entram

| Regra | Resumo com palavras próprias | Fonte |
|---|---|---|
| APR-01 | Enviado vira validado ou recusado | aba Regras de negócio |
| APR-02 | O gestor valida os apontamentos das OS da sua unidade e das de baixo; o admin, todos; o profissional não valida | aba Regras de negócio |
| APR-03 | Recusar exige motivo com pelo menos 10 caracteres | aba Regras de negócio |
| APR-04 | A validação pode ser desfeita enquanto o período está aberto, e o apontamento volta a aguardar | aba Regras de negócio |
| APR-05 | Dá para validar vários apontamentos de uma vez | aba Regras de negócio |
| APR-07 e SAL-01 | Recusado não consome saldo; validado consome as horas a faturar gravadas | aba Regras de negócio |

## Decisões que valem aqui

- D24 e D25: ao validar, a extra é multiplicada pelo percentual do contrato e o total a faturar fica gravado (regulares + banco + extra x percentual). O gestor da OS aprova a extra ao validar; o sistema sugere a divisão e o gestor aceita.
- D40: o recusado é final; não volta ao profissional.
- P5 (sessão de 22/12): o gestor edita o apontamento com justificativa; Devolver virou Recusar.
- P3 e D42: o administrador tem a mesma tela, com todas as unidades.

## Assumido nesta entrega (vira decisão)

- **Editar** vale para o apontamento aguardando validação e para o validado, enquanto o período da data está aberto. O validado continua validado, com o percentual atual e o total a faturar recalculados. É o que a v5 faz e o Riple também edita o validado.
- A **justificativa do ajuste** é obrigatória (pelo menos 10 caracteres), fica gravada e aparece para o profissional em Meus apontamentos.
- Ao editar, valem de novo as checagens do registro (AP-01, AP-03, AP-04, AP-05, AP-08, D9, D18), para o profissional dono do apontamento e sem contar o próprio apontamento no saldo e no dia. Dá para trocar a OS por outro perfil em que a pessoa está alocada, ou manter o atual mesmo se ela foi removida dele.
- **Recusar** só vale para o que aguarda validação. O validado precisa ser desfeito antes.
- **Validar em lote** é tudo ou nada: se um falhar, nenhum é validado.
- Validar, editar e desfazer são recusados se a data já está num período fechado.

## Fica de fora

- Aprovação da extra por um gestor de superintendência, achado subindo a árvore (APR-06): D25.
- Ajuste manual da divisão entre banco e extra: o gestor aceita a sugestão (D24).
- Aviso por e-mail ao profissional na recusa (APR-03): ele vê o motivo em Meus apontamentos.
- Lançar horas em nome do profissional (D46).

## Contrato da API

| Método e rota | Quem | Corpo | Resposta |
|---|---|---|---|
| `GET /api/validacao` | Admin, Gestor | | `{ pendentes: [...], validados: [...] }` das OS visíveis; validados só de período aberto |
| `GET /api/validacao/:id/opcoes` | Admin, Gestor | | perfis em que o dono pode estar (para a edição) |
| `POST /api/validacao/validar` | Admin, Gestor | `{ ids: string[] }` | `200` lista validada |
| `POST /api/validacao/:id/recusar` | Admin, Gestor | `{ motivo }` | `200` apontamento |
| `POST /api/validacao/:id/desfazer` | Admin, Gestor | | `200` apontamento |
| `PUT /api/validacao/:id` | Admin, Gestor | `{ itemOsId, data, entrada, saida, descricao, justificativa }` | `200` apontamento |

Mensagens:

- "Descreva o motivo com pelo menos 10 caracteres."
- "Escreva a justificativa do ajuste com pelo menos 10 caracteres."
- "Selecione ao menos um apontamento."
- "Só é possível recusar apontamento aguardando validação."
- "Este apontamento já foi validado ou recusado." (validar o que não aguarda)
- "Só é possível desfazer um apontamento validado."
- "Só é possível ajustar apontamento aguardando validação ou validado."
- "Esta data pertence a um período já fechado."
- As do registro, com "do mesmo profissional" no horário que coincide.

## Cenários

### APR-01 e D24: validar
- Apontamento com 8h regulares, 2h de banco e 1h de extra, contrato a 150%: validado com percentual 150 e 11h30 a faturar.
- Validar um recusado ou um já validado: recusado com a mensagem.

### APR-02: quem valida
- O gestor da Gerência valida o apontamento de OS da Gerência; o de OS fora da árvore dele dá 403.
- O admin valida qualquer um. O profissional dá 403.

### APR-03: recusar
- Motivo com 9 caracteres: recusado. Com 10: recusado o apontamento, e o saldo volta.
- Recusar um validado: recusado com a mensagem.

### APR-04: desfazer
- Validado de período aberto volta a aguardar, sem percentual e sem total a faturar.
- Período fechado: recusado.

### APR-05: lote
- Dois pendentes validados juntos. Um pendente e um recusado juntos: nenhum é validado.

### P5: editar
- Trocar a saída de 19h para 16h recalcula as horas; justificativa curta é recusada.
- Validado editado continua validado, com o total a faturar recalculado.
- Horário que coincide com outro apontamento do mesmo profissional no dia é recusado; o próprio apontamento não conta.
- Saldo: o próprio apontamento não conta como consumo ao conferir.
