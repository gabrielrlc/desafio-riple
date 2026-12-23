# Specs por módulo

Uma spec curta por módulo do escopo, escrita **antes** do código do módulo. Ela diz quais regras entram e como cada uma se comporta, em cenários que viram testes.

As regras e decisões vêm do documento de acompanhamento (abas Regras de negócio e Decisões). A spec só cita o código da regra (ex.: `AP-05`) e a decisão (ex.: `D19`): não inventa regra. Se faltar algo, vira dúvida em aberto no documento.

## Fluxo de um módulo

1. Copiar [`_modelo.md`](_modelo.md) para `NN-modulo.md` e preencher as regras e os cenários.
2. Escrever os testes dos cenários de regra **primeiro** (TDD): eles falham.
3. Implementar até os testes passarem.
4. Telas e cadastros simples: testar depois, sem TDD.
5. Fechar a issue do módulo no board com `Closes #N` no commit.

## Convenção de testes

- Regra de domínio fica em função pura, sem banco nem framework, em `apps/api/src/<modulo>/regras/`. Assim o teste é rápido e não precisa de mock.
- O nome do teste começa pelo código da regra, para ligar teste e regra:

```ts
describe('AP-05 almoço', () => {
  it('AP-05: desconta 1h quando o dia passa de 6h', () => { /* ... */ });
});
```

- Para achar todos os testes de uma regra:

```bash
grep -rn "AP-05" apps/api/src
```

## Módulos

| Nº | Módulo | Spec | Issue |
|---|---|---|---|
| 1 | Acesso e perfis | [01-acesso.md](01-acesso.md) | [#1](https://github.com/gabrielrlc/desafio-riple/issues/1) |
| 2 | Cadastros | [02-cadastros.md](02-cadastros.md) | [#2](https://github.com/gabrielrlc/desafio-riple/issues/2) |
| 3 | Ordem de serviço | [03-ordem-servico.md](03-ordem-servico.md) | [#3](https://github.com/gabrielrlc/desafio-riple/issues/3) |
| 4 | Apontamento de horas | [04-apontamento.md](04-apontamento.md) | [#4](https://github.com/gabrielrlc/desafio-riple/issues/4) |
| 5 | Aprovação | [05-aprovacao.md](05-aprovacao.md) | [#5](https://github.com/gabrielrlc/desafio-riple/issues/5) |
| 6 | Períodos e fechamento | [06-periodos.md](06-periodos.md) | [#6](https://github.com/gabrielrlc/desafio-riple/issues/6) |
| 7 | Faturamento | [07-faturamento.md](07-faturamento.md) | [#7](https://github.com/gabrielrlc/desafio-riple/issues/7) |
