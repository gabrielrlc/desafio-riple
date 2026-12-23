# 03 - Ordem de serviço

**Issue:** #3 · **Protótipo:** https://riple-do-zero.vercel.app/prototipo/v4 (Gestor, tela "Ordens de serviço")

## Objetivo

O gestor abre a OS sobre um contrato: escolhe quanto de cada perfil profissional a OS reserva, aloca os profissionais do fornecedor e acompanha o saldo de horas de cada perfil. Isso deixa tudo pronto para o profissional apontar (módulo 4).

## Regras que entram

| Regra | Resumo | Fonte |
|---|---|---|
| OS-01 | Número único, contrato, unidade e vigência (sem projeto e sem ESP, D15) | aba Regras de negócio |
| OS-02 | A vigência da OS cabe na vigência do contrato | aba Regras de negócio |
| OS-07 | Item da OS aponta para um item (não grupo) do contrato, não passa do disponível e copia o valor da hora | aba Regras de negócio |
| OS-08 | Só o profissional alocado num item aponta na OS; pode estar em vários itens | aba Regras de negócio |
| SAL-01 | Saldo = capacidade menos consumo; enviado e validado consomem, rejeitado não | aba Regras de negócio |
| SAL-03 | O saldo é controlado por item da OS | aba Regras de negócio |
| AC-05 | O gestor vê e gerencia a OS da sua unidade e das unidades abaixo; o admin vê tudo | aba Regras de negócio |
| AC-06 | O profissional só vê as OS em que está alocado | aba Regras de negócio |

## Decisões que valem aqui

- D14: só se aloca profissional do fornecedor do contrato (responde OS-09).
- D15: OS sem ESP e sem projeto; status ativa, suspensa e encerrada.
- D24 e D26: enquanto o apontamento está enviado, ele consome a previsão (regulares + banco + extra x percentual do contrato), calculada na hora; o validado consome as horas faturáveis gravadas.
- AP-12: cada apontamento vira minutos inteiros antes de somar; meio minuto exato arredonda para baixo.

## Simplificação assumida (nova)

- **Transições de status** (OS-05 está em dúvida no Riple): ativa e suspensa trocam entre si; ativa ou suspensa podem ser encerradas; encerrada não volta. Só a OS ativa recebe apontamento (AP-04, módulo 4). OS encerrada fica só para leitura e não recebe alocação; a suspensa ainda recebe, porque pode voltar (D39).

## Diferenças em relação ao protótipo v4

Comparado tela a tela em 22/12 (D35 a D37):

- **Alinhado ao protótipo:** com um só contrato ativo, ele já vem escolhido na nova OS; os dados de exemplo são os do protótipo (OS 0001 de 01/11 a 31/12, 60h e 20h, saldo de 34h e 4h).
- **Mantido, como decisão:** descrição e processo SEI na nova OS (OS-01); botões de status e "Alocar" no cartão da OS; unidade escolhida numa lista, e não digitada.
- **Diferenças visuais mantidas:** horas sempre no formato "320h" ou "134h30" e milhar com ponto ("1.680h").

## Pedidos da sessão de 22/12 (issue #14)

- **P3:** o administrador vê as OS de todas as unidades e faz tudo o que o gestor faz nelas (AC-05 já previa).
- **P4:** o gestor ou o administrador remove um profissional de um perfil da OS. Bloqueia só se o profissional tiver apontamento aguardando validação naquele perfil; validado ou recusado não impedem e continuam no histórico e no faturamento. A OS encerrada não aceita remoção. Não há confirmação antes de remover, porque dá para alocar de novo na hora. O Riple bloqueia com qualquer apontamento; vale o pedido do cliente.

## Pedidos da sessão de 23/12 (P11 a P13, decisão D62)

Só a tela muda; a API continua a mesma. Protótipo: https://riple-do-zero.vercel.app/prototipo/v7/index.html

- **P11, filtros:** busca por texto (número, descrição, processo SEI, contrato ou fornecedor, sem diferenciar acento nem maiúscula; várias palavras precisam aparecer todas), situação (ativa, suspensa, encerrada) e, só para o administrador, unidade. Os filtros se combinam, "Limpar filtros" volta a mostrar tudo e o resumo diz "N de M ordem(ns) de serviço". Os indicadores do topo continuam somando todas as OS visíveis.
- **P12, cadastro no topo:** o botão "Nova ordem de serviço" fica ao lado do título. Ele abre o formulário logo abaixo dos indicadores, com a borda azul de edição e o botão Cancelar; com o formulário aberto, o botão do topo some.
- **P13, ir até a OS nova:** depois de salvar, o formulário fecha, os filtros são limpos, a lista rola até a OS nova e ela fica destacada por 3 segundos. O aviso no canto diz "OS ... aberta. Ela está destacada na lista.".

## Fica de fora

- OS por pontos de função, mista e provisória (OS-06, OS-10), D8.
- ESP, projeto e a reserva do valor da OS na ESP (OS-03), D15.
- Alertas de consumo de saldo (SAL-06).
- Editar a OS, mudar a quantidade de um item e acrescentar item depois de aberta: o fluxo da demo só abre, aloca e remove alocação.
- Fiscal da OS (só aparece nos documentos do SEI, cortados).
- Saldo negativo (SAL-05): sem edição de quantidade nem lançamento de exceção, ele não acontece.

## Contrato da API

| Método e rota | Quem | Corpo | Resposta |
|---|---|---|---|
| `GET /api/os` | todos | | lista de OS visíveis (AC-05, AC-06) |
| `POST /api/os` | Admin, Gestor | `{ numero, descricao, processoSei?, contratoId, unidadeId, inicio, fim, itens: [{ itemContratoId, quantidadeMinutos, pessoaIds? }] }` | `201` OS |
| `PATCH /api/os/:id/status` | Admin, Gestor | `{ status }` | `200` OS |
| `POST /api/os/:id/itens/:itemId/alocacoes` | Admin, Gestor | `{ pessoaId }` | `201` OS |
| `DELETE /api/os/:id/itens/:itemId/alocacoes/:pessoaId` | Admin, Gestor | | `200` OS; `400` com pendente ou OS encerrada; `404` se não está alocado |

OS na resposta:

```json
{
  "id": "...", "numero": "OS 0002/2026", "descricao": "...", "processoSei": null,
  "status": "ATIVA", "inicio": "2026-12-01", "fim": "2026-12-31",
  "unidade": { "id": "...", "nome": "...", "sigla": "..." },
  "contrato": { "id": "...", "numero": "...", "fornecedor": { "id": "...", "razaoSocial": "..." } },
  "capacidadeMinutos": 9600, "consumidoMinutos": 480, "saldoMinutos": 9120, "valorTotal": "16000.00",
  "itens": [{
    "id": "...", "itemContratoId": "...", "descricao": "Analista pleno",
    "quantidadeMinutos": 9600, "valorHora": "100.00",
    "consumidoMinutos": 480, "saldoMinutos": 9120,
    "alocados": [{ "id": "...", "nome": "..." }]
  }]
}
```

- Para o profissional, a lista traz só as OS em que ele está alocado.
- O gestor só abre OS e muda status em OS da unidade dele ou de uma abaixo dela. Fora disso, `403`.
- Erro de regra: `400 { message }`. Número repetido: `409`. OS que não existe ou que a pessoa não vê: `404`.

### Mensagens

- "Informe o número da OS." / "Informe a descrição da OS." / "Contrato não encontrado." / "Unidade não encontrada."
- "O fim da vigência deve ser depois do início."
- "A vigência da OS precisa estar dentro da vigência do contrato."
- "Informe as horas de pelo menos um perfil."
- "O perfil não pertence ao contrato da OS."
- "O mesmo perfil aparece mais de uma vez."
- "As horas de cada perfil devem ser maiores que zero."
- "O contrato não tem horas disponíveis suficientes para \"<perfil>\"."
- "Só se aloca profissional do fornecedor do contrato." / "Só se aloca pessoa com perfil Profissional." / "Profissional desativado não pode ser alocado."
- "Profissional já alocado neste perfil."
- "Você só gerencia OS da sua unidade e das unidades abaixo dela."
- "Mudança de status não permitida: de <de> para <para>."
- "Já existe OS com este número."

## Cenários

### OS-02: vigência
- Dado o contrato de 01/01/2026 a 31/12/2026, OS de 01/12/2026 a 31/12/2026 é aceita.
- OS de 01/12/2026 a 15/01/2027 é recusada com a mensagem de vigência.
- OS com fim antes do início é recusada (fim igual ao início vale, como no contrato).

### OS-07: horas do contrato
- Dado o item com 1.000h e 600h já reservadas por outra OS, pedir 400h é aceito; 401h é recusado.
- Duas OS abertas ao mesmo tempo não passam juntas do disponível (a reserva trava os itens do contrato).
- O valor da hora do item da OS é o do item do contrato no momento da abertura.

### D14 e OS-08: alocação
- Profissional de outro fornecedor é recusado.
- Gestor ou Admin sem perfil Profissional é recusado.
- O mesmo profissional pode estar em dois itens da mesma OS; no mesmo item duas vezes, não.

### SAL-01 e SAL-03: saldo
- Item com 80h, um apontamento validado de 8h faturáveis e um enviado com previsão de 10h: consumido 18h, saldo 62h.
- Apontamento rejeitado não consome.
- Previsão de um enviado com 8h regulares, 2h de banco e 1h de extra a 150%: 11h30.
- Extra de 1 minuto a 150% dá 1,5 minuto: arredonda para 1 minuto.

### Status
- Ativa para suspensa, suspensa para ativa, ativa para encerrada e suspensa para encerrada são aceitas.
- Encerrada para qualquer outro é recusada.

### P4: remover alocação
- Profissional com 1 apontamento aguardando validação no perfil: recusado com "Ana Ribeiro tem 1 apontamento(s) aguardando validação nesta OS. Valide ou recuse antes de desalocar."
- Com o apontamento recusado (ou validado), a remoção é aceita e o apontamento continua gravado.
- Remover de novo quem não está alocado: 404.
- OS encerrada: recusado com "OS encerrada fica só para leitura."
- Profissional tentando remover: 403.

### Visibilidade
- O gestor da Gerência vê a OS da Gerência; não vê a OS de uma unidade fora da árvore dele.
- O profissional vê só as OS em que está alocado.
- O administrador vê as OS de todas as unidades (P3).

### P11: filtros
- "portal" acha a OS pela descrição; "frota contrato 0007" exige as duas palavras.
- Situação Suspensa mostra só as suspensas; limpar volta a todas.
- O gestor não vê o filtro de unidade; o administrador vê.
- Sem resultado: "Nenhuma ordem de serviço com estes filtros.".

### P12 e P13: nova OS
- O formulário só aparece ao clicar em "Nova ordem de serviço"; Cancelar fecha.
- Depois de abrir a OS, a nova fica destacada e os filtros voltam ao padrão.
