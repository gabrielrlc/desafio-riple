# 01 - Acesso e perfis

**Issue:** #1 · **Protótipo:** https://riple-do-zero.vercel.app/prototipo/v3 (tela de login, menu lateral e menu do usuário)

## Objetivo

A pessoa entra com e-mail e senha, vê só o menu do(s) seu(s) perfil(is) e a API recusa qualquer chamada sem sessão válida ou sem o perfil exigido.

## Regras que entram

| Regra | Resumo com palavras próprias | Fonte |
|---|---|---|
| AC-02 | Uma pessoa pode ter vários perfis e soma o acesso de todos | documento, aba Regras de negócio |
| AC-08 | Pessoa desativada não entra; se for desativada com sessão aberta, a sessão para de valer na próxima chamada | documento, aba Regras de negócio |
| AC-11 | Login simulado com e-mail e senha (no Riple é gov.br) | documento, aba Regras de negócio |

## Decisões que valem aqui

- D13: três perfis, Administrador (`ADMIN`), Gestor (`GESTOR`) e Profissional (`ATE`).
- D26: senha guardada só como hash (scrypt), nunca em texto.

## Fica de fora

- Matriz de permissões editável pelo admin (AC-03): o acesso é fixo por perfil, no código. Com três perfis, a matriz não muda nada na demo.
- Cadastro e edição de pessoas e perfis (AC-04, AC-10): entram no módulo 2 (cadastros).
- Visibilidade por unidade e por alocação (AC-05, AC-06): cada módulo aplica o filtro nas próprias consultas (OS, apontamentos).
- Troca de senha, recuperação de senha, bloqueio por tentativas: não fazem parte do trabalho do Riple (o login real é gov.br).

## Contrato da API

| Método e rota | Acesso | Resposta |
|---|---|---|
| `POST /api/acesso/login` `{ email, senha }` | público | `200 { token, usuario }` ou `401 { message }` |
| `GET /api/acesso/eu` | com sessão | `200 usuario` |
| `GET /api/health` | público | como antes |

`usuario` = `{ id, nome, email, perfis: ('ADMIN'|'GESTOR'|'ATE')[], unidade: { id, nome, sigla } | null, fornecedor: { id, razaoSocial } | null }`.

- O token é JWT (8 horas), enviado em `Authorization: Bearer <token>`.
- Toda rota exige sessão, exceto as marcadas como públicas.
- Rota com perfil exigido responde `403` a quem não tem nenhum dos perfis pedidos.
- E-mail sem diferença entre maiúsculas e minúsculas.

## Menu por perfil (protótipo v5, pedido P3 da sessão de 22/12, issue #14)

| Perfil | Itens |
|---|---|
| Administrador | Fornecedores; Contratos; Pessoas; Ordens de serviço; Validação de horas; Períodos; Faturamento |
| Gestor | Ordens de serviço; Validação de horas; Períodos; Faturamento |
| Profissional | Registrar horas; Meus apontamentos |

Com mais de um perfil, o menu junta os itens, sem repetir (AC-02).

P3: o administrador vê e altera todas as telas de gestão. As telas do profissional (Registrar horas, Meus apontamentos) ficam fora do menu dele até a resposta da sessão de 23/12 (o administrador lança horas em nome do profissional?). A saída de "Períodos" do menu do gestor é o P6, no módulo de períodos.

## Cenários

### AC-11: login

- **Dado** a pessoa ativa `carla.mendes@exemplo.dev` com senha `riple123`
- **Quando** ela entra com esse e-mail (em qualquer caixa) e essa senha
- **Então** recebe o token e os dados dela, com os perfis

- **Quando** a senha está errada, ou o e-mail não existe
- **Então** recebe `401` com a mesma mensagem "E-mail ou senha inválidos." (não revela se o e-mail existe)

### AC-08: pessoa desativada

- **Dado** uma pessoa desativada, com a senha certa
- **Quando** tenta entrar
- **Então** recebe `401` "Usuário desativado. Procure o administrador."

- **Dado** uma sessão aberta de uma pessoa que foi desativada depois
- **Quando** faz qualquer chamada
- **Então** recebe `401`

### AC-02: vários perfis

- **Dado** uma pessoa com os perfis Gestor e Administrador
- **Quando** chama uma rota que exige Administrador, ou uma que exige Gestor
- **Então** é atendida nas duas
- **E** o menu mostra os itens dos dois perfis, sem repetir "Períodos"

### Sessão

- Sem token, com token inválido ou vencido: `401`.
- No front, `401` em qualquer chamada leva de volta ao login.
- "Sair" apaga a sessão do navegador.

## Dúvidas em aberto

- Nenhuma para este módulo.
