# Modelo de dados

Modelo do escopo aprovado: cadastros, OS por horas, apontamento, validação, fechamento de período e faturamento (decisões D7 e D8). Os códigos entre parênteses (`AP-08`, `D19`) são as regras e decisões do documento de acompanhamento. O schema está em [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma).

```mermaid
erDiagram
    Unidade ||--o{ Unidade : "pai de"
    Unidade ||--o{ Pessoa : "lota"
    Unidade ||--o{ OrdemServico : "dona de"
    Fornecedor ||--o{ Pessoa : "emprega (ATE)"
    Fornecedor ||--o{ Contrato : "assina"
    Contrato ||--o{ ItemContrato : "tem"
    ItemContrato ||--o{ ItemContrato : "agrupa"
    Contrato ||--o{ OrdemServico : "autoriza"
    OrdemServico ||--o{ ItemOS : "reserva"
    ItemContrato ||--o{ ItemOS : "é reservado em"
    ItemOS ||--o{ Alocacao : "aloca"
    Pessoa ||--o{ Alocacao : "é alocada"
    ItemOS ||--o{ Apontamento : "recebe"
    Pessoa ||--o{ Apontamento : "aponta"
    PeriodoMensal ||--o{ PeriodoFaturamento : "aplicado a cada OS"
    OrdemServico ||--o{ PeriodoFaturamento : "fatura em"
    PeriodoFaturamento ||--o{ Apontamento : "congela no fechamento"
    PeriodoFaturamento ||--o{ LinhaFaturamento : "valor por pessoa e item"
```

## Escolhas

| Escolha | Por quê |
|---|---|
| Tempo sempre em **minutos inteiros** (`Int`): quantidade de horas, saldo, horas apontadas. Horário do dia = minutos desde 00:00 | Toda conta do Riple é em minutos inteiros (AP-12). Inteiro não tem erro de arredondamento, e a tela converte para `8h00` |
| Dinheiro em `Decimal` (numeric), nunca `Float` | Valor do faturamento precisa ser exato até o centavo (FAT-02) |
| Minutos do apontamento **calculados e guardados** em dois momentos | No envio: almoço, trabalhados, regulares, banco e extra (o sistema sugere até 2h de banco e o resto como extra). Na validação: o **percentual** e os **faturáveis**, que antes ficam vazios; desfazer a validação limpa os dois (AP-08, AP-09, D19, D24). Um `CHECK` garante que só o validado tem esses dois campos. O faturamento só soma, e o período fechado não muda se o percentual do contrato mudar depois (PER-08) |
| **Saldo calculado**, não guardado: quantidade do item da OS menos a previsão dos apontamentos `ENVIADO` e os faturáveis dos `VALIDADO` | É a regra do Riple (SAL-01, SAL-03, APR-07): rejeitar devolve o saldo sem precisar atualizar nada. O saldo é consumido no envio pela previsão: regulares + banco + extra x percentual atual do contrato, calculada na hora, sem gravar (D24, D26, responde SAL-02). Como o contrato não é editado no escopo, o percentual não muda entre o envio e a validação; se a edição entrar, ela não deve mudar o percentual com apontamento pendente |
| Valor e capacidade do contrato **calculados** a partir dos itens | CAD-05; grupos de itens não entram na soma |
| Período de faturamento **por OS** (`PeriodoMensal` x `OrdemServico`) | É como a regra define (PER-01). A tela pode fechar o ciclo inteiro de uma vez fechando o período de cada OS |
| Fechamento grava **linhas congeladas** (`LinhaFaturamento`) por pessoa e item | Fórmula FAT-02 (soma os minutos, multiplica pela tarifa, divide por 60, arredonda a centavos) aplicada uma vez; reabrir apaga as linhas (PER-12) |
| Perfis como lista de enum na pessoa | Três perfis fixos (D13), e a pessoa pode ter mais de um (AC-02) |
| Restrições no banco (`CHECK`), além da aplicação | Vigência, faixas de minutos, motivo obrigatório na rejeição e quem fechou o período ficam protegidos mesmo se uma regra escapar do código. Testadas em [`test/modelo.e2e-spec.ts`](../apps/api/test/modelo.e2e-spec.ts) |
| Apagar é restrito (`onDelete: Restrict`) | Fornecedor, contrato e item usados não se excluem, só se inativam (CAD-03, CAD-06) |

## Simplificações (fora do escopo, D8)

| No Riple | Aqui |
|---|---|
| Vários perfis e matriz de permissões `módulo:ação` editável (AC-01, AC-03) | Três perfis fixos no código |
| Login pelo gov.br (AC-11) | E-mail e senha, com hash scrypt |
| OS por pontos de função, mista e provisória (OS-06, OS-10) | Só OS por horas, sem campo de tipo |
| ESP, projeto e apontamento sem OS (OS-03, AP-13) | Fora (D15) |
| Divisão automática do apontamento (AP-14) | Fora: sem saldo, bloqueia (D18) |
| Estados do período aguardando assinatura e faturado; esteira do SEI (PER-03, FAT-06) | Só aberto e fechado; processo SEI é só texto na OS |
| Versões congeladas a cada fechamento (PER-10) | Uma versão: reabrir apaga as linhas e o próximo fechamento recalcula |
| Parâmetros de banco de horas por contrato, com vigência (CAD-08) | Jornada 8h e sugestão de até 2h/dia de banco fixas (D24). O gestor ajustar extra e banco na mão fica como evolução (D24). Só o percentual da extra pode vir do contrato; vazio = 150% (D19), e a tela sugere 150. Mínimo de 100%, sem teto (D28, assumida). Sem os 200% de fim de semana, que o Riple não aplica hoje (D19, confirmado pelo João Pedro) |
| Histórico de alterações | Só quem avaliou o apontamento e quem fechou o período, com data |

## Dados de exemplo

`npm run db:seed` cria os mesmos dados do protótipo v4, todos fictícios: fornecedor Alfa Tecnologia, contrato CT-001/2026 com dois perfis, OS 0001/2026 na Gerência de Sistemas (01/11 a 31/12, 60h de pleno e 20h de sênior), cinco apontamentos de dezembro (três validados, dois enviados) e dois ciclos (21/11 a 20/12 e 21/12 a 20/01). Usuários `diego.moreira@exemplo.dev`, `carla.mendes@exemplo.dev`, `ana.ribeiro@exemplo.dev` e `bruno.castro@exemplo.dev`, senha `riple123`. Pode rodar mais de uma vez. Além disso, `prisma/seed-ampliado.ts` acrescenta volume e todas as situações (OS suspensas, encerradas e sem saldo, apontamentos recusados e ajustados, o ciclo de 21/10 a 20/11 já fechado com linhas de faturamento), sem mexer nesses dados da demo.
