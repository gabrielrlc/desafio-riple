# 07 - Faturamento

**Issue:** #7 · **Protótipo:** https://riple-do-zero.vercel.app/prototipo/v5/index.html (Gestor ou Administrador, tela "Faturamento")

## Objetivo

A gestão vê, para um período, quanto cada profissional vai faturar em cada perfil: horas regulares, banco, extras, total em minutos, valor da hora e valor. Com o período aberto, é uma prévia; fechado, são os números congelados.

## Regras que entram

| Regra | Resumo com palavras próprias | Fonte |
|---|---|---|
| FAT-01 | Só entram apontamentos validados | aba Regras de negócio |
| FAT-02 | Por grupo (pessoa e perfil): soma os minutos, multiplica pelo valor da hora, divide por 60 e arredonda a centavos. O total é a soma dos grupos já arredondados | aba Regras de negócio |
| FAT-04 | Aberto e fechado usam a mesma conta, então fechar não muda o valor | aba Regras de negócio |
| FAT-05 | O valor sai do total a faturar gravado no apontamento, que já tem a extra multiplicada. O faturamento não multiplica de novo | aba Regras de negócio |
| AP-12 | Tudo em minutos inteiros | aba Regras de negócio |
| APR-02 | O gestor vê as OS da sua unidade e das de baixo; o admin vê todas | aba Regras de negócio |

## Decisões que valem aqui

- D19 e D24: a extra é multiplicada só na validação.
- D8: o fluxo termina no valor a faturar do período; sem esteira de documentos.
- P3 e D42: o administrador tem a tela, com todas as unidades.

## Assumido nesta entrega (vira decisão)

- O **grupo** é pessoa e perfil da OS (o item da OS). Como cada perfil da OS aponta para um item do contrato, dá o mesmo grupo de FAT-02, com a coluna da OS ao lado, como na v5.
- **Arredondamento a centavos**: meio centavo sobe (a conta é feita em centavos inteiros).
- A tela abre no primeiro período por data de início, como na v5, e troca pelo seletor.

## Fica de fora

- Esteira de documentos, relatório do fornecedor, termos e assinaturas no SEI (FAT-06, FAT-07): D8.
- Órfãos no mesmo grupo (FAT-03): D11.
- Exportar relatório em arquivo.

## Contrato da API

| Método e rota | Quem | Resposta |
|---|---|---|
| `GET /api/faturamento/periodos` | Admin, Gestor | `[{ id, nome, inicio, fim, status }]` em ordem de início |
| `GET /api/faturamento/:periodoId` | Admin, Gestor | `{ periodo, linhas: [{ pessoa, perfil, os, minutosRegulares, minutosBanco, minutosExtra, minutosFaturaveis, valorHora, valor }], minutos, profissionais, valor }` |

Valores em reais vão como texto com duas casas ("2520.00"), para não perder centavos.

## Cenários

### FAT-02: valor do grupo

- **Dado** 480 + 480 minutos a R$ 150,00 a hora
- **Então** o grupo vale R$ 2.400,00
- E 1 minuto a R$ 100,00 vale R$ 1,67 (166,67 centavos arredonda para 167)
- E o total é a soma dos grupos já arredondados

### FAT-01: só validados

- **Dado** um apontamento aguardando validação e um recusado no período
- **Então** nenhum dos dois entra no faturamento

### FAT-05: sem multiplicar de novo

- **Dado** um validado com 8h regulares, 2h de banco e 1h extra a 150%
- **Então** o grupo soma 690 minutos (8h + 2h + 1h30), e o valor sai desses 690

### FAT-04: fechar não muda o valor

- **Dado** a prévia de um período aberto
- **Quando** o administrador fecha
- **Então** o faturamento do período fechado mostra os mesmos números

### APR-02: o que cada um vê

- **Dado** um gestor de outra unidade
- **Então** as linhas das OS que ele não gerencia não aparecem
- E o profissional recebe acesso negado (403)
