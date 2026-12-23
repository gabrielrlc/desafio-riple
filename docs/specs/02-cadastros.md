# 02 - Cadastros

**Issue:** #2 · **Protótipo:** https://riple-do-zero.vercel.app/prototipo/v3 (Administrador, tela "Fornecedores e contratos")

## Objetivo

O administrador cadastra fornecedores, contratos com os perfis profissionais (horas e valor da hora) e as pessoas que vão usar o sistema, deixando tudo pronto para o gestor abrir a OS.

## Regras que entram

| Regra | Resumo com palavras próprias | Fonte |
|---|---|---|
| CAD-01 | Pessoa: CPF obrigatório, válido e único; e-mail único; nome com pelo menos 3 letras | documento, aba Regras de negócio |
| CAD-02 | Fornecedor: razão social e CNPJ válido e único | documento, aba Regras de negócio |
| CAD-04 | Contrato: número único, fornecedor ativo, objeto e vigência com fim depois do início | documento, aba Regras de negócio |
| CAD-05 | Valor e capacidade do contrato são a soma dos itens | documento, aba Regras de negócio |
| CAD-08 | O contrato pode ter percentual próprio de hora extra; sem ele vale o padrão | documento, aba Regras de negócio |
| AC-10 | Gestor precisa de unidade; Profissional precisa de fornecedor | documento, aba Regras de negócio |

## Decisões que valem aqui

- D13: perfis Administrador, Gestor e Profissional.
- D19 e D28: percentual da hora extra do contrato é opcional; vazio vale 150%; não pode ser menor que 100%; sem teto.
- D8: itens de contrato só por horas.

## Fica de fora

- **Editar e inativar** fornecedor e contrato (CAD-03, CAD-06): o fluxo da demo só cria. Pessoa ganhou editar e inativar com o C1 (abaixo).
- **Grupos de itens de contrato** (parte de CAD-05): o protótipo e a demo usam itens simples. O banco já aceita grupos; a tela não.
- **Cadastro de unidades**: as unidades vêm da carga inicial; a tela de pessoa só escolhe uma delas.
- **Parâmetros de banco de horas por contrato** (parte de CAD-08): vale o padrão de 2h por dia.

## Acréscimo ao protótipo

O protótipo v3 não tem cadastro de pessoas, e sem ele não há como alocar alguém de um fornecedor novo. Entra uma tela "Pessoas" no menu do administrador (já no protótipo v4).

Diferenças em relação ao v4, decididas na D35: a pessoa pode ter vários perfis (caixas de marcar, regra AC-02), e o menu do usuário mostra o e-mail e "Sair" em vez de "Trocar de usuário".

## Telas separadas (P2, sessão de 22/12, issue #14)

"Fornecedores e contratos" virou duas telas, como na v5:

- **Fornecedores:** lista "Fornecedores cadastrados" com o número de contratos de cada um e o formulário "Novo fornecedor".
- **Contratos:** os cartões dos contratos com os perfis e o formulário "Novo contrato".

As regras e a API não mudam; é só organização das telas.

## Editar e inativar pessoa (C1, sessão de 23/12, decisão D62)

Protótipo: https://riple-do-zero.vercel.app/prototipo/v7/index.html (Administrador, tela Pessoas).

- O botão "Nova pessoa" fica ao lado do título e abre o formulário acima da lista, com a borda azul e Cancelar. Cada pessoa tem Editar e, conforme a situação, Inativar ou Reativar.
- **Editar** muda nome, e-mail, perfis, unidade e fornecedor, com as mesmas regras do cadastro (CAD-01, AC-10). O CPF e a senha não mudam por aqui. Ao tirar o perfil Gestor, a unidade sai; ao tirar Profissional, o fornecedor sai. E-mail repetido dá 409.
- **AC-04:** o administrador não muda os próprios perfis nem se inativa; outro administrador faz isso.
- **Alocado (assumido):** quem está alocado em OS ativa ou suspensa não perde o perfil Profissional nem troca de fornecedor. A alocação precisa ser removida antes (P4). Alocação em OS encerrada não conta, porque ela não pode ser removida.
- **Inativar, nunca apagar:** a pessoa inativa não entra no sistema (a sessão aberta cai no pedido seguinte), não aparece para alocação e mantém o histórico. Inativar pede confirmação na tela; Reativar não.
- Fornecedor trocado precisa estar ativo.

## Contrato da API

Todas as rotas exigem o perfil Administrador, salvo `GET /api/unidades` e as listas, que o Gestor também lê (vai precisar delas para abrir a OS).

| Método e rota | Corpo | Resposta |
|---|---|---|
| `GET /api/fornecedores` | | lista `{ id, razaoSocial, cnpj, ativo }` |
| `POST /api/fornecedores` | `{ razaoSocial, cnpj }` | `201` fornecedor |
| `GET /api/contratos` | | lista de contrato (abaixo) |
| `POST /api/contratos` | `{ numero, objeto, fornecedorId, inicio, fim, percentualHoraExtra?, itens: [{ descricao, quantidadeMinutos, valorHora }] }` | `201` contrato |
| `GET /api/pessoas` | | lista `{ id, nome, email, cpf, perfis, ativo, unidade, fornecedor }` |
| `POST /api/pessoas` | `{ nome, email, cpf, senha, perfis, unidadeId?, fornecedorId? }` | `201` pessoa (sem senha) |
| `PUT /api/pessoas/:id` | `{ nome, email, perfis, unidadeId?, fornecedorId? }` | `200` pessoa (C1) |
| `PATCH /api/pessoas/:id/situacao` | `{ ativo }` | `200` pessoa (C1) |
| `GET /api/unidades` | | lista `{ id, nome, sigla }` |

Contrato na resposta: `{ id, numero, objeto, fornecedor: { id, razaoSocial }, inicio, fim, percentualHoraExtra, percentualEfetivo, ativo, capacidadeMinutos, valorTotal, itens: [{ id, descricao, quantidadeMinutos, valorHora, reservadoMinutos, disponivelMinutos }] }`.

- Datas em `AAAA-MM-DD`. Tempo em minutos inteiros. Dinheiro como texto com 2 casas (`"100.00"`).
- CPF e CNPJ aceitos com ou sem máscara; gravados só com os dígitos.
- Erro de regra: `400 { message }` em português, dizendo o campo. Duplicado: `409 { message }`.
- `reservadoMinutos` é a soma do que as OS já reservaram daquele item.

## Cenários

### CAD-02: fornecedor

- CNPJ com dígito verificador errado: recusa com "CNPJ inválido."
- CNPJ com máscara (`11.222.333/0001-81`) é aceito e gravado como `11222333000181`.
- CNPJ já cadastrado: `409` "Já existe fornecedor com este CNPJ."
- Razão social com menos de 3 letras: recusa.

### CAD-04: contrato

- Fim antes do início: recusa com "O fim da vigência deve ser depois do início."
- Fornecedor inativo ou inexistente: recusa.
- Número repetido: `409`.
- Sem objeto ou sem nenhum item: recusa.
- Item com horas ou valor zero ou negativo: recusa.

### CAD-05: totais

- Itens de 1.000h a R$ 90,00 e 800h a R$ 110,00: capacidade 1.800h (108.000 minutos) e valor R$ 178.000,00.

### CAD-08, D28: percentual da hora extra

- Sem percentual: grava vazio e `percentualEfetivo` = 150.
- Percentual 99: recusa com "O percentual da hora extra não pode ser menor que 100%."
- Percentual 250: aceito.

### CAD-01 e AC-10: pessoa

- CPF com dígito verificador errado: recusa com "CPF inválido."
- E-mail ou CPF já cadastrados: `409`.
- Sem perfil: recusa.
- Gestor sem unidade: recusa com "Gestor precisa de unidade."
- Profissional sem fornecedor: recusa com "Profissional precisa de fornecedor."
- E-mail gravado em minúsculas; senha inicial com pelo menos 6 caracteres, guardada só como hash.

### C1: editar e inativar pessoa
- Editar o nome e o e-mail de um gestor: 200, e o e-mail repetido dá 409.
- Administrador tentando mudar os próprios perfis: 400 "Você não altera o seu próprio perfil: peça a outro administrador.".
- Profissional alocado em OS ativa trocando de fornecedor: 400 com a mensagem da alocação; alocado só em OS encerrada: pode.
- Inativar: a pessoa não entra mais ("Usuário desativado. Procure o administrador."); reativar devolve o acesso.
- Administrador se inativando: 400 "Você não pode inativar a si mesmo.".
- Gestor ou profissional editando ou inativando: 403.

## Dúvidas em aberto

- Nenhuma para este módulo.
