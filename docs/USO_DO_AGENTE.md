# Uso do agente

> Exportado em 23/12/2026 da aba **Uso do agente** do documento de acompanhamento "Riple do zero: acompanhamento do projeto" (VolundOS), conforme a decisão D21. O documento continua sendo a fonte viva; os códigos entre parênteses (D19, AP-08, P7) são as decisões, regras e pedidos registrados lá.

Como o agente Desafio Riple 1, no VolundOS, foi usado e conduzido ao longo da semana.

## Pedidos e resultados

Mais recentes primeiro.

| Data | Pedido | O que o agente fez | Funcionou? | O que ajustei |
| --- | --- | --- | --- | --- |
| 23/12/2026 | Deixar o sistema publicado mais rápido | Mediu o tempo de cada chamada, achou a causa (servidor nos EUA e banco em São Paulo), criou o banco nos EUA e mediu de novo: de até 1,6 s para menos de 0,4 s | Sim | Aprovei a troca do banco antes de ele fazer |
| 23/12/2026 | Publicar o sistema | Fez a API entregar a tela, criou o banco no Neon e o serviço no Render pela chave guardada no cofre, testou o endereço e registrou como resetar os dados | Em parte | Precisei instalar o app do Render no GitHub; a tela antiga que vi era cópia guardada no navegador |
| 23/12/2026 | Procurar falhas fora do caminho feliz | Testou cliques ao mesmo tempo, duplo clique, textos enormes e tentativas de login; achou sete brechas, abriu as issues e corrigiu com testes | Sim | Pedi as issues antes da correção |
| 23/12/2026 | Levar os pedidos da sessão de quarta ao sistema | Três blocos (validação, OS, pessoas), cada um com spec, testes antes do código e comparação com o protótipo v7 | Sim | Testei cada bloco antes de pedir a PR |
| 23/12/2026 | Separar os pedidos da sessão de quarta e fazer o protótipo v7 | Separou P7 a P13 e os compromissos C1 e C2 numa aba e publicou a v7 | Sim | Pedi um card de pendentes do período e depois desfiz |
| 23/12/2026 | Tirar o salto na troca de tela | Achou a causa (o formulário do fim da tela aparecia antes da lista) e corrigiu em todas as telas | Em parte | Precisei descrever o salto com mais detalhe antes de ele achar |
| 23/12/2026 | Propor um visual novo | Mostrou cinco propostas em imagem, fez o protótipo v6 e levou ao sistema, com celular e tablet | Sim | Pedi para valer em todas as telas, não só na validação |
| 23/12/2026 | Mais dados de exemplo e rolagem nas listas longas | Ampliou os dados de exemplo e pôs rolagem própria nas listas e tabelas | Em parte | A página quebrou com a rolagem e precisou de correção |
| 23/12/2026 | Testar o fluxo de ponta a ponta e voltar os dados | Rodou o fluxo completo no sistema e restaurou o banco | Em parte | O Prisma bloqueia o reset para o agente; ele restaurou por SQL e depois passou a usar uma cópia do banco |
| 22/12/2026 | Separar os pedidos da sessão de terça e fazer um por vez | Separou P1 a P6 numa aba, publicou o protótipo v5 e fez quatro blocos, cada um com PR | Sim | Pedi para não fazer tudo de uma vez |
| 22/12/2026 | Material para as sessões com o cliente | Gerou em PDF a apresentação, as perguntas e a cola da demo com dados prontos para copiar | Sim | Pedi a cola com os dados prontos e um documento só com as novidades da sessão |
| 22/12/2026 | Construir o módulo de apontamento | Escreveu a spec, os testes das regras antes do código, a API e os testes com o banco; um subagente fez as telas Registrar horas e Meus apontamentos; testou no navegador o cálculo, o bloqueio por saldo e a correção do devolvido | Sim | Retomei depois do adiamento da sessão |
| 22/12/2026 | Material para a sessão com o cliente | Gerou em PDF as perguntas e respostas, a explicação do protótipo v4, o roteiro de apoio e a apresentação para o cliente, com escopo e plano de prioridades | Sim | Pedi uma versão sem instruções para mim, tirei as perguntas de confirmação e pedi o plano de prioridades explícito |
| 22/12/2026 | Renomear a aba Escopo para defender | Trocou o nome da aba e as citações a ela nas outras abas | Sim |  |
| 22/12/2026 | Atualizar o documento inteiro | Revisou todas as abas: status e registro do dia, regras confirmadas pelo João Pedro, andamento dos módulos e mudanças de escopo, e este registro | Sim | Percebi que várias abas estavam desatualizadas e pedi a revisão geral |
| 22/12/2026 | Pôr na v4 do protótipo o que o sistema tem a mais na OS | Acrescentou descrição, processo SEI, unidade em lista, Alocar e botões de status, e testou no navegador | Sim | Aprovei alterar a v4 no lugar, como exceção à regra de versão nova |
| 22/12/2026 | Explicar por que o sistema não estava igual ao protótipo e alinhar | Reconheceu que não comparava as telas; comparou cada tela com a v4, alinhou os dados de exemplo e o contrato já escolhido, e registrou as diferenças que ficam | Em parte | Fui eu que notei a diferença; pedi o alinhamento e a comparação virou regra (D38) |
| 22/12/2026 | Registrar as decisões de método (SDD, TDD, issues) | Registrou D30 a D34 e a seção "Como o projeto é conduzido"; acrescentou regras rastreáveis e dúvida que não vira regra inventada | Sim |  |
| 22/12/2026 | Criar uma aba com o que defender na reunião | Criou a aba Escopo, com cortes, simplificações, decisões assumidas, prioridade e perguntas | Sim | A ordem do que entra se sobrar tempo ficou como proposta, sem minha aprovação ainda |
| 22/12/2026 | Construir o módulo de ordem de serviço | Escreveu a spec, as regras com teste antes do código e a API; um subagente fez a tela; testou no navegador e corrigiu dois defeitos de layout | Sim | O subagente parou por limite de uso e foi retomado |
| 22/12/2026 | Construir o módulo de cadastros e o protótipo v4 | Fez fornecedor, contrato e pessoas, com testes, e publicou a v4 com a tela Pessoas | Sim | Pedi a dica dos campos ao lado, para os campos ficarem alinhados |
| 22/12/2026 | Resolver erros ao rodar o sistema na minha máquina | Explicou a falta do JWT\_SECRET e da instalação do tsx; mudou a mensagem de erro e o seed para redefinir a senha de exemplo | Em parte | Precisei mandar print duas vezes até o login funcionar |
| 22/12/2026 | Construir o módulo de acesso e perfis | Fez login com e-mail e senha, sessão que cai ao desativar a pessoa, acesso por perfil e menu por perfil | Sim |  |
| 21/12/2026 | Juntar o trabalho num chat só | Baixou o repositório do código, conferiu a PR do modelo de dados e atualizou o que estava defasado | Sim | Antes eu repassava mensagens entre dois chats, e as decisões colidiram na numeração |
| 21/12/2026 | Definir a regra de hora extra depois da resposta do João Pedro | Propôs multiplicar a extra só na validação, com o percentual do contrato, e explicou o perfil Aprovador | Sim | Escolhi o próprio gestor da OS aprovando; pedi a v3 em vez de mudar a v2 |
| 21/12/2026 | Redigir as perguntas ao João Pedro | Escreveu a mensagem sobre hora extra e split | Sim | Pedi uma versão mais curta e que citasse a dependência do split com o que foi cortado |
| 21/12/2026 | Avaliar se os cortes de escopo estão certos | Separou os cortes certos dos cortes por prioridade, com custo de trazer de volta | Sim |  |
| 21/12/2026 | Decidir se esperava a validação do protótipo para começar o código | Recomendou começar o código já e usar o protótipo como especificação | Sim | Segui a recomendação (D30) |
| 21/12/2026 | Fazer o protótipo do fluxo inteiro | Publicou a v1 e depois a v2, com visual de produto, login e menu por perfil | Sim | Pedi a v2 para o protótipo parecer o sistema final |
| 21/12/2026 | Corrigir o erro do seed (spawn tsx) | Não respondeu: o limite diário de execuções do agente acabou | Não | Retomei na manhã seguinte |
| 21/12/2026 | Tirar a documentação do site | Passou as regras, o kickoff e o uso do agente para este documento e deixou o site só com protótipo e status | Sim | Achei o envio de cada mudança para o site lento demais; escopo, fluxo da demo e decisões ficaram de fora para eu revisar antes |
| 21/12/2026 | Registrar o kickoff | Organizou em tópicos o que lembrei da reunião, que não foi gravada | Sim |  |
| 21/12/2026 | Separar no site o que é para o cliente do que é registro | Reorganizou o menu em duas áreas e dividiu as decisões em produto e técnicas | Em parte | Depois troquei a ideia por site mínimo e documentação aqui |
| 21/12/2026 | Propor o fluxo da demo e as prioridades | Propôs o fluxo de ponta a ponta e o escopo por módulo, com o motivo de cada corte | Em revisão | Questionei se as 14 perguntas eram necessárias; ficaram 4 |
| 21/12/2026 | Levantar as regras de negócio do Riple | Dividiu a leitura entre quatro subagentes, um por grupo de módulos, conferiu trechos das fontes e montou a lista de regras com fonte, estado e perguntas | Sim |  |
| 21/12/2026 | Enviar o site para o GitHub | O envio pelo git foi recusado por permissão mesmo depois de liberar e reconectar; enviou pela integração do GitHub | Em parte | Liberei o repositório para o app do VolundOS e reconectei a integração |
| 21/12/2026 | Criar um site de acompanhamento, no modelo de um projeto da Volund | Montou o site em VitePress, com página de versões do protótipo | Sim |  |
| 21/12/2026 | Criar a documentação do projeto | Criou este documento com cinco abas | Sim |  |
| 21/12/2026 | Como organizar protótipo e documentação | Propôs protótipo antes do código e documentação separada por público | Sim | Segui com as duas propostas |
| 21/12/2026 | Ler o curso Riple para baixinhos | Não conseguiu abrir o link: o material não está compartilhado com o agente | Não | Pedir acesso ou o material em arquivo |
| 21/12/2026 | Explicar o desafio e propor as etapas da semana | Resumiu o documento do desafio e propôs um plano dia a dia | Sim |  |

## Ajustes no agente

Mudanças nas instruções, skills ou artefatos do agente, com o motivo.

| Data | O que mudou | Por quê |
| --- | --- | --- |
| 23/12/2026 | Credenciais do Neon e do Render guardadas no cofre do agente | Publicar sem a chave passar pela conversa nem pelo repositório |
| 23/12/2026 | Memória do agente: um bloco por vez, material de sessão só com as novidades e mensagens no canto da tela | Preferências minhas, para as próximas conversas seguirem sem eu repetir |
| 22/12/2026 | Instruções do agente ganharam as seções "Este projeto" (repositórios e documento), "Ao terminar cada módulo" (spec e TDD, comparar com o protótipo, testes e build, atualizar o documento e a memória) e "Protótipo" (versão publicada não muda sem aprovação) | As regras estavam só na memória, e o agente deixou de segui-las: o sistema saiu diferente do protótipo e o documento ficou desatualizado. Na instrução elas têm mais peso |
| 22/12/2026 | Memória do agente: comparar cada tela com o protótipo antes de dar como pronta, e só mudar versão publicada do protótipo com aprovação explícita | O sistema saía diferente do protótipo; a v4 foi alterada como exceção |
| 21/12/2026 | Trabalho num chat só, com subagentes para partes independentes (D29) | Dois chats exigiam repasse manual e geraram conflito |
| 21/12/2026 | Memória do agente passou a guardar o repositório, a stack, o site, o escopo e as decisões | Para qualquer conversa nova começar sabendo o estado do projeto |
