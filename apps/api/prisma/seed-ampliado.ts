// Dados de exemplo ampliados, para testar o sistema com volume e com todas as
// situações (aba "Pedidos" do documento, 23/12). Tudo fictício: nomes
// inventados, CPFs e CNPJs sem dígito verificador válido, de propósito.
//
// Roda depois da base de seed.ts e não mexe nela: o roteiro da demo (Ana,
// Bruno, Carla e Diego na OS 0001/2026) continua igual. Pode rodar várias
// vezes: tudo é procurado antes de ser criado.
//
// O que entra:
// - 2 unidades novas e 2 gestores novos (um deles também administrador);
// - 7 fornecedores novos (um inativo), 9 contratos, 14 OS em todas as
//   situações (ativa, suspensa, encerrada, sem saldo, quase sem saldo, sem
//   ninguém alocado) e 26 pessoas (duas inativas);
// - apontamentos validados, recusados com motivo, ajustados pela gestão, com
//   banco e com extra (120%, 130% e 150%);
// - o período Outubro/Novembro 2026 já fechado, com o faturamento congelado;
// - apontamentos aguardando validação só no período atual, para não travar o
//   fechamento de Novembro/Dezembro na demo além dos dois de sempre.
//
// Os minutos saem das mesmas regras do sistema (calcularMinutos,
// horasAFaturar, agruparFaturamento), e o seed para com erro se algum perfil
// de OS ficar com saldo negativo.

import type { PrismaClient } from '../src/generated/prisma/client.js';
import { Perfil, StatusOS } from '../src/generated/prisma/enums.js';
import { calcularMinutos } from '../src/apontamento/regras/calculo.js';
import { horasAFaturar } from '../src/validacao/regras/validacao.js';
import { percentualEfetivo } from '../src/cadastros/regras/contrato.js';
import { saldoDoItem } from '../src/os/regras/saldo.js';
import {
  agruparFaturamento,
  emCentavos,
  emReais,
} from '../src/faturamento/regras/faturamento.js';

const horas = (h: number) => h * 60;
const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

export interface BaseDoSeed {
  senhaHash: string;
  diretoriaId: string;
  gerenciaId: string;
  alfaId: string;
  contratoAlfaId: string;
  diegoId: string;
  carlaId: string;
}

/** Dias úteis (segunda a sexta) entre duas datas, inclusive. */
function diasUteis(inicio: string, fim: string): string[] {
  const dias: string[] = [];
  for (
    let d = dia(inicio);
    d <= dia(fim);
    d = new Date(d.getTime() + 86_400_000)
  ) {
    const semana = d.getUTCDay();
    if (semana !== 0 && semana !== 6) dias.push(d.toISOString().slice(0, 10));
  }
  return dias;
}

const FORNECEDORES = [
  { chave: 'beta', razaoSocial: 'Beta Sistemas Ltda', cnpj: '30000000000102' },
  {
    chave: 'gama',
    razaoSocial: 'Gama Consultoria em TI Ltda',
    cnpj: '30000000000103',
  },
  { chave: 'delta', razaoSocial: 'Delta Dados S.A.', cnpj: '30000000000104' },
  {
    chave: 'epsilon',
    razaoSocial: 'Épsilon Infraestrutura Ltda',
    cnpj: '30000000000105',
  },
  { chave: 'zeta', razaoSocial: 'Zeta Software Ltda', cnpj: '30000000000106' },
  {
    chave: 'eta',
    razaoSocial: 'Eta Serviços Digitais Ltda',
    cnpj: '30000000000107',
  },
  // Inativo e sem contrato: aparece na lista, mas não pode receber contrato novo.
  {
    chave: 'teta',
    razaoSocial: 'Teta Tecnologia Ltda',
    cnpj: '30000000000108',
    ativo: false,
  },
];

interface ContratoSeed {
  numero: string;
  fornecedor: string;
  objeto: string;
  inicio: string;
  fim: string;
  percentual: number | null;
  itens: [descricao: string, horas: number, valorHora: string][];
}

const CONTRATOS: ContratoSeed[] = [
  {
    numero: 'CT-002/2026',
    fornecedor: 'beta',
    objeto: 'Testes e qualidade de software',
    inicio: '2026-01-01',
    fim: '2026-12-31',
    percentual: null,
    itens: [
      ['Analista de testes', 800, '90.00'],
      ['Analista de qualidade sênior', 400, '110.00'],
    ],
  },
  {
    numero: 'CT-003/2026',
    fornecedor: 'gama',
    objeto: 'Consultoria em processos e arquitetura',
    inicio: '2026-03-01',
    fim: '2027-02-28',
    percentual: null,
    itens: [
      ['Analista de negócios', 1200, '105.00'],
      ['Arquiteto de software', 600, '160.00'],
    ],
  },
  {
    numero: 'CT-004/2026',
    fornecedor: 'delta',
    objeto: 'Ciência e engenharia de dados',
    inicio: '2026-02-01',
    fim: '2027-01-31',
    percentual: null,
    itens: [
      ['Cientista de dados', 900, '140.00'],
      ['Engenheiro de dados', 900, '130.00'],
    ],
  },
  {
    numero: 'CT-005/2026',
    fornecedor: 'epsilon',
    objeto: 'Sustentação de infraestrutura e redes',
    inicio: '2026-01-01',
    fim: '2026-12-31',
    percentual: 120,
    itens: [
      ['Analista de infraestrutura', 1000, '95.00'],
      ['Analista de redes', 600, '90.00'],
    ],
  },
  {
    numero: 'CT-006/2026',
    fornecedor: 'zeta',
    objeto: 'Desenvolvimento de sistemas legados',
    inicio: '2026-04-01',
    fim: '2026-12-31',
    percentual: null,
    itens: [['Desenvolvedor pleno', 1000, '100.00']],
  },
  {
    numero: 'CT-007/2026',
    fornecedor: 'eta',
    objeto: 'Design de interfaces e suporte ao usuário',
    inicio: '2026-06-01',
    fim: '2027-05-31',
    percentual: 130,
    itens: [
      ['Designer de interfaces', 500, '95.00'],
      ['Analista de suporte', 800, '70.00'],
    ],
  },
  {
    // Vigência já terminada: fica na lista, sem OS.
    numero: 'CT-008/2025',
    fornecedor: 'alfa',
    objeto: 'Manutenção de sistemas (contrato anterior)',
    inicio: '2025-01-01',
    fim: '2025-12-31',
    percentual: null,
    itens: [['Analista de sistemas júnior', 1000, '75.00']],
  },
  {
    numero: 'CT-009/2026',
    fornecedor: 'gama',
    objeto: 'Gestão de projetos de tecnologia',
    inicio: '2026-07-01',
    fim: '2027-06-30',
    percentual: null,
    itens: [['Gerente de projetos', 400, '150.00']],
  },
  {
    numero: 'CT-010/2026',
    fornecedor: 'delta',
    objeto: 'Administração de bancos de dados',
    inicio: '2026-09-01',
    fim: '2027-08-31',
    percentual: 175,
    itens: [['Administrador de banco de dados', 500, '135.00']],
  },
];

interface PessoaSeed {
  nome: string;
  email: string;
  cpf: string;
  perfis: Perfil[];
  unidade?: string;
  fornecedor?: string;
  ativo?: boolean;
}

const ate = (
  nome: string,
  usuario: string,
  cpf: string,
  fornecedor: string,
  ativo = true,
): PessoaSeed => ({
  nome,
  email: `${usuario}@exemplo.dev`,
  cpf,
  perfis: [Perfil.ATE],
  fornecedor,
  ativo,
});

const PESSOAS: PessoaSeed[] = [
  {
    nome: 'Marcos Lima',
    email: 'marcos.lima@exemplo.dev',
    cpf: '00000000201',
    perfis: [Perfil.GESTOR],
    unidade: 'GINF',
  },
  // Dois perfis (AC-02): administra e também é gestora da diretoria inteira.
  {
    nome: 'Paula Nunes',
    email: 'paula.nunes@exemplo.dev',
    cpf: '00000000202',
    perfis: [Perfil.ADMIN, Perfil.GESTOR],
    unidade: 'DTI',
  },
  ate('Elisa Duarte', 'elisa.duarte', '00000000203', 'beta'),
  ate('Fábio Rocha', 'fabio.rocha', '00000000204', 'beta'),
  ate('Gisele Prado', 'gisele.prado', '00000000205', 'beta'),
  ate('Hugo Martins', 'hugo.martins', '00000000206', 'gama'),
  ate('Isabela Freitas', 'isabela.freitas', '00000000207', 'gama'),
  ate('Júlio Barros', 'julio.barros', '00000000208', 'gama'),
  ate('Karina Souza', 'karina.souza', '00000000209', 'delta'),
  ate('Leonardo Pires', 'leonardo.pires', '00000000210', 'delta'),
  ate('Mariana Teixeira', 'mariana.teixeira', '00000000211', 'delta'),
  ate('Nelson Cardoso', 'nelson.cardoso', '00000000212', 'epsilon'),
  ate('Olívia Ramos', 'olivia.ramos', '00000000213', 'epsilon'),
  ate('Pedro Lopes', 'pedro.lopes', '00000000214', 'epsilon'),
  ate('Quésia Moura', 'quesia.moura', '00000000215', 'zeta'),
  ate('Rafael Antunes', 'rafael.antunes', '00000000216', 'zeta'),
  ate('Sabrina Lima', 'sabrina.lima', '00000000217', 'eta'),
  ate('Tiago Fernandes', 'tiago.fernandes', '00000000218', 'eta'),
  ate('Úrsula Campos', 'ursula.campos', '00000000219', 'eta'),
  ate('Valter Nogueira', 'valter.nogueira', '00000000220', 'alfa'),
  ate('Wesley Matos', 'wesley.matos', '00000000221', 'alfa'),
  ate('Bianca Torres', 'bianca.torres', '00000000222', 'alfa'),
  ate('Caio Mendonça', 'caio.mendonca', '00000000223', 'gama'),
  ate('Débora Siqueira', 'debora.siqueira', '00000000224', 'zeta'),
  ate('Yara Fontes', 'yara.fontes', '00000000225', 'beta', false),
  ate('Zélia Brito', 'zelia.brito', '00000000226', 'delta', false),
];

interface OsSeed {
  numero: string;
  descricao: string;
  contrato: string;
  unidade: string;
  inicio: string;
  fim: string;
  status: StatusOS;
  itens: [perfil: string, horas: number, alocados: string[]][];
}

const ORDENS: OsSeed[] = [
  {
    numero: 'OS 0002/2026',
    descricao: 'Testes de regressão do portal de serviços',
    contrato: 'CT-002/2026',
    unidade: 'GSIS',
    inicio: '2026-11-01',
    fim: '2027-01-31',
    status: StatusOS.ATIVA,
    itens: [
      ['Analista de testes', 200, ['elisa.duarte', 'fabio.rocha']],
      // Quase sem saldo: sobram 3h.
      ['Analista de qualidade sênior', 40, ['gisele.prado']],
    ],
  },
  {
    numero: 'OS 0003/2026',
    descricao: 'Mapeamento dos processos de compras',
    contrato: 'CT-003/2026',
    unidade: 'CDEV',
    inicio: '2026-10-01',
    fim: '2027-01-31',
    status: StatusOS.ATIVA,
    itens: [
      ['Analista de negócios', 260, ['hugo.martins', 'isabela.freitas']],
      ['Arquiteto de software', 60, ['julio.barros']],
    ],
  },
  {
    numero: 'OS 0004/2026',
    descricao: 'Sustentação da rede das unidades',
    contrato: 'CT-005/2026',
    unidade: 'GINF',
    inicio: '2026-10-01',
    fim: '2026-12-31',
    status: StatusOS.ATIVA,
    itens: [
      ['Analista de infraestrutura', 260, ['nelson.cardoso', 'olivia.ramos']],
      ['Analista de redes', 80, ['pedro.lopes']],
    ],
  },
  {
    numero: 'OS 0005/2026',
    descricao: 'Painel de indicadores de atendimento',
    contrato: 'CT-004/2026',
    unidade: 'GSIS',
    inicio: '2026-11-01',
    fim: '2027-01-31',
    status: StatusOS.SUSPENSA,
    itens: [
      ['Cientista de dados', 100, ['karina.souza']],
      ['Engenheiro de dados', 100, ['leonardo.pires']],
    ],
  },
  {
    numero: 'OS 0006/2026',
    descricao: 'Migração do sistema de protocolo',
    contrato: 'CT-006/2026',
    unidade: 'GINF',
    inicio: '2026-09-01',
    fim: '2026-12-15',
    status: StatusOS.ENCERRADA,
    itens: [['Desenvolvedor pleno', 160, ['quesia.moura', 'rafael.antunes']]],
  },
  {
    // Encerrada, com as horas já faturadas no período fechado de Outubro/Novembro.
    numero: 'OS 0007/2026',
    descricao: 'Correções do sistema de atendimento',
    contrato: 'CT-001/2026',
    unidade: 'GSIS',
    inicio: '2026-10-01',
    fim: '2026-11-30',
    status: StatusOS.ENCERRADA,
    itens: [
      ['Analista de sistemas pleno', 96, ['valter.nogueira']],
      ['Desenvolvedor sênior', 40, ['wesley.matos']],
    ],
  },
  {
    // Sem saldo: as 24h já foram validadas.
    numero: 'OS 0008/2026',
    descricao: 'Redesenho das telas do portal',
    contrato: 'CT-007/2026',
    unidade: 'CDEV',
    inicio: '2026-11-15',
    fim: '2026-12-31',
    status: StatusOS.ATIVA,
    itens: [['Designer de interfaces', 24, ['sabrina.lima']]],
  },
  {
    numero: 'OS 0009/2026',
    descricao: 'Suporte de segundo nível aos usuários',
    contrato: 'CT-007/2026',
    unidade: 'GINF',
    inicio: '2026-11-01',
    fim: '2027-04-30',
    status: StatusOS.ATIVA,
    itens: [['Analista de suporte', 300, ['tiago.fernandes', 'ursula.campos']]],
  },
  {
    numero: 'OS 0010/2026',
    descricao: 'Modelo de dados do novo cadastro',
    contrato: 'CT-004/2026',
    unidade: 'CDEV',
    inicio: '2026-12-01',
    fim: '2027-03-31',
    status: StatusOS.ATIVA,
    itens: [['Engenheiro de dados', 120, ['mariana.teixeira']]],
  },
  // Daqui para baixo, OS sem ninguém alocado, esperando a gestão.
  {
    numero: 'OS 0011/2026',
    descricao: 'Planejamento da migração para a nuvem',
    contrato: 'CT-009/2026',
    unidade: 'DTI',
    inicio: '2026-12-01',
    fim: '2027-06-30',
    status: StatusOS.ATIVA,
    itens: [['Gerente de projetos', 80, []]],
  },
  {
    numero: 'OS 0012/2026',
    descricao: 'Otimização dos bancos de dados',
    contrato: 'CT-010/2026',
    unidade: 'GINF',
    inicio: '2026-12-01',
    fim: '2027-02-28',
    status: StatusOS.ATIVA,
    itens: [['Administrador de banco de dados', 100, []]],
  },
  {
    numero: 'OS 0013/2026',
    descricao: 'Testes de acessibilidade do portal',
    contrato: 'CT-002/2026',
    unidade: 'CDEV',
    inicio: '2026-12-15',
    fim: '2027-02-28',
    status: StatusOS.ATIVA,
    itens: [['Analista de testes', 60, []]],
  },
  {
    numero: 'OS 0014/2026',
    descricao: 'Arquitetura do barramento de serviços',
    contrato: 'CT-003/2026',
    unidade: 'GSIS',
    inicio: '2026-12-01',
    fim: '2027-02-28',
    status: StatusOS.SUSPENSA,
    itens: [['Arquiteto de software', 40, []]],
  },
  {
    numero: 'OS 0015/2026',
    descricao: 'Automação de rotinas de infraestrutura',
    contrato: 'CT-005/2026',
    unidade: 'GINF',
    inicio: '2026-12-21',
    fim: '2026-12-31',
    status: StatusOS.ATIVA,
    itens: [['Analista de infraestrutura', 120, []]],
  },
];

/** Ciclo já fechado, anterior ao Novembro/Dezembro da base. */
const CICLO_FECHADO = {
  referencia: '2026-10',
  nome: 'Outubro/Novembro 2026',
  inicio: '2026-10-21',
  fim: '2026-11-20',
  fechadoEm: '2026-11-23T14:00:00Z',
};

type Situacao =
  'VALIDADO' | 'RECUSADO' | 'AJUSTADO' | 'PENDENTE' | 'AJUSTADO_PENDENTE';

interface Rotina {
  usuario: string;
  /** [início, fim, quantos dias úteis, horários de saída em ciclo]; entrada às 8h. */
  blocos: [inicio: string, fim: string, dias: number, saidas: number[]][];
}

// Dias de 21/10 a 20/11 caem no período fechado; de 21/11 a 20/12, no período
// da demo (validados); de 21/12 em diante, no período atual (pendentes).
const ROTINAS: Rotina[] = [
  {
    usuario: 'elisa.duarte',
    blocos: [
      ['2026-11-23', '2026-12-18', 8, [17, 17, 19]],
      ['2026-12-21', '2026-12-23', 3, [17]],
    ],
  },
  {
    usuario: 'fabio.rocha',
    blocos: [
      ['2026-11-23', '2026-12-18', 7, [17, 18, 17, 20]],
      ['2026-12-21', '2026-12-22', 2, [17]],
    ],
  },
  {
    usuario: 'gisele.prado',
    blocos: [
      ['2026-12-01', '2026-12-04', 4, [17]],
      ['2026-12-22', '2026-12-22', 1, [13]],
    ],
  },
  {
    usuario: 'hugo.martins',
    blocos: [
      ['2026-10-26', '2026-11-13', 6, [17]],
      ['2026-11-23', '2026-12-18', 8, [17, 19]],
      ['2026-12-21', '2026-12-23', 2, [17]],
    ],
  },
  {
    usuario: 'isabela.freitas',
    blocos: [
      ['2026-10-26', '2026-11-13', 5, [17]],
      ['2026-11-23', '2026-12-18', 7, [17]],
    ],
  },
  {
    usuario: 'julio.barros',
    blocos: [
      ['2026-11-30', '2026-12-11', 4, [17, 20]],
      ['2026-12-21', '2026-12-21', 1, [19]],
    ],
  },
  { usuario: 'karina.souza', blocos: [['2026-11-23', '2026-12-04', 5, [17]]] },
  {
    usuario: 'leonardo.pires',
    blocos: [['2026-11-23', '2026-12-04', 4, [17, 18]]],
  },
  {
    usuario: 'mariana.teixeira',
    blocos: [
      ['2026-12-07', '2026-12-18', 6, [17, 19]],
      ['2026-12-21', '2026-12-23', 3, [17]],
    ],
  },
  {
    usuario: 'nelson.cardoso',
    blocos: [
      ['2026-10-26', '2026-11-13', 5, [17]],
      ['2026-11-23', '2026-12-18', 6, [17, 20]],
      ['2026-12-21', '2026-12-22', 2, [20]],
    ],
  },
  {
    usuario: 'olivia.ramos',
    blocos: [
      ['2026-10-26', '2026-11-13', 5, [17]],
      ['2026-11-23', '2026-12-18', 5, [17, 18]],
    ],
  },
  {
    usuario: 'pedro.lopes',
    blocos: [
      ['2026-11-23', '2026-12-18', 5, [17]],
      ['2026-12-21', '2026-12-21', 1, [17]],
    ],
  },
  {
    usuario: 'quesia.moura',
    blocos: [
      ['2026-10-26', '2026-11-13', 4, [17]],
      ['2026-11-23', '2026-12-11', 6, [17, 19]],
    ],
  },
  {
    usuario: 'rafael.antunes',
    blocos: [['2026-11-23', '2026-12-11', 5, [17]]],
  },
  { usuario: 'sabrina.lima', blocos: [['2026-11-23', '2026-11-25', 3, [17]]] },
  {
    usuario: 'tiago.fernandes',
    blocos: [
      ['2026-11-23', '2026-12-18', 8, [17, 17, 21]],
      ['2026-12-21', '2026-12-23', 3, [17, 20]],
    ],
  },
  {
    usuario: 'ursula.campos',
    blocos: [
      ['2026-11-23', '2026-12-18', 6, [17]],
      ['2026-12-22', '2026-12-23', 2, [17]],
    ],
  },
  {
    usuario: 'valter.nogueira',
    blocos: [
      ['2026-10-26', '2026-11-13', 8, [17, 19]],
      ['2026-11-23', '2026-11-24', 1, [17]],
    ],
  },
  { usuario: 'wesley.matos', blocos: [['2026-10-26', '2026-11-06', 4, [17]]] },
];

const ATIVIDADES = [
  'Levantamento de requisitos com a área de negócio',
  'Análise e correção de defeitos registrados',
  'Revisão de código e testes automatizados',
  'Reunião de acompanhamento com a gestão da OS',
  'Documentação técnica das entregas da semana',
  'Implantação em ambiente de testes e conferência',
  'Atendimento a chamados da fila de suporte',
];

/** Situações fora do padrão, por pessoa e dia (o resto segue o período). */
const EXCECOES: Record<
  string,
  { situacao: Situacao; texto: string; saidaOriginal?: number }
> = {
  'hugo.martins|2026-12-01': {
    situacao: 'RECUSADO',
    texto: 'Atividade não prevista no escopo da OS.',
  },
  'karina.souza|2026-11-27': {
    situacao: 'RECUSADO',
    texto: 'Dia sem entrega registrada no acompanhamento.',
  },
  'tiago.fernandes|2026-11-26': {
    situacao: 'RECUSADO',
    texto: 'Horário em conflito com o plantão de outra equipe.',
  },
  'isabela.freitas|2026-12-02': {
    situacao: 'AJUSTADO',
    texto: 'A profissional informou que saiu às 17h, e não às 18h.',
    saidaOriginal: 18,
  },
  'olivia.ramos|2026-11-25': {
    situacao: 'AJUSTADO',
    texto: 'Saída corrigida conforme o registro da portaria: 18h, e não 19h.',
    saidaOriginal: 19,
  },
  'fabio.rocha|2026-12-22': {
    situacao: 'AJUSTADO_PENDENTE',
    texto:
      'O profissional avisou que entrou às 8h, mas saiu às 17h, e não às 18h.',
    saidaOriginal: 18,
  },
};

const NO_PERIODO_FECHADO = (data: string) =>
  data >= CICLO_FECHADO.inicio && data <= CICLO_FECHADO.fim;
const NO_PERIODO_ATUAL = (data: string) => data >= '2026-12-21';

export async function semearAmpliado(
  prisma: PrismaClient,
  base: BaseDoSeed,
): Promise<string[]> {
  const unidadeId: Record<string, string> = {
    DTI: base.diretoriaId,
    GSIS: base.gerenciaId,
  };
  for (const u of [
    { sigla: 'GINF', nome: 'Gerência de Infraestrutura', pai: 'DTI' },
    { sigla: 'CDEV', nome: 'Coordenação de Desenvolvimento', pai: 'GSIS' },
  ]) {
    const salva = await prisma.unidade.upsert({
      where: { sigla: u.sigla },
      update: {},
      create: { sigla: u.sigla, nome: u.nome, paiId: unidadeId[u.pai] },
    });
    unidadeId[u.sigla] = salva.id;
  }

  const fornecedorId: Record<string, string> = { alfa: base.alfaId };
  for (const f of FORNECEDORES) {
    const salvo = await prisma.fornecedor.upsert({
      where: { cnpj: f.cnpj },
      update: { ativo: f.ativo ?? true },
      create: {
        razaoSocial: f.razaoSocial,
        cnpj: f.cnpj,
        ativo: f.ativo ?? true,
      },
    });
    fornecedorId[f.chave] = salvo.id;
  }

  const pessoaId: Record<string, string> = {};
  for (const p of PESSOAS) {
    const dados = {
      nome: p.nome,
      email: p.email,
      perfis: p.perfis,
      ativo: p.ativo ?? true,
      unidadeId: p.unidade ? unidadeId[p.unidade] : null,
      fornecedorId: p.fornecedor ? fornecedorId[p.fornecedor] : null,
    };
    const salva = await prisma.pessoa.upsert({
      where: { cpf: p.cpf },
      update: { ...dados, senhaHash: base.senhaHash },
      create: { ...dados, cpf: p.cpf, senhaHash: base.senhaHash },
    });
    pessoaId[p.email.split('@')[0]] = salva.id;
  }
  const marcos = pessoaId['marcos.lima'];
  const paula = pessoaId['paula.nunes'];

  // Contratos: o CT-001/2026 é da base; os itens são procurados pela descrição.
  const contratos: Record<
    string,
    {
      id: string;
      percentual: number | null;
      itens: Record<string, { id: string; valorHora: string }>;
    }
  > = {};
  const itensDaBase = await prisma.itemContrato.findMany({
    where: { contratoId: base.contratoAlfaId },
  });
  contratos['CT-001/2026'] = {
    id: base.contratoAlfaId,
    percentual: null,
    itens: Object.fromEntries(
      itensDaBase.map((i) => [
        i.descricao,
        { id: i.id, valorHora: String(i.valorHora) },
      ]),
    ),
  };
  for (const c of CONTRATOS) {
    const salvo = await prisma.contrato.upsert({
      where: { numero: c.numero },
      update: {},
      create: {
        numero: c.numero,
        objeto: c.objeto,
        fornecedorId: fornecedorId[c.fornecedor],
        inicio: dia(c.inicio),
        fim: dia(c.fim),
        percentualHoraExtra: c.percentual,
      },
    });
    const itens: Record<string, { id: string; valorHora: string }> = {};
    for (const [descricao, h, valorHora] of c.itens) {
      const existente = await prisma.itemContrato.findFirst({
        where: { contratoId: salvo.id, descricao },
      });
      const item =
        existente ??
        (await prisma.itemContrato.create({
          data: {
            contratoId: salvo.id,
            descricao,
            quantidadeMinutos: horas(h),
            valorHora,
          },
        }));
      itens[descricao] = { id: item.id, valorHora };
    }
    contratos[c.numero] = { id: salvo.id, percentual: c.percentual, itens };
  }

  // OS, perfis e alocações.
  const alocacaoDe: Record<
    string,
    {
      itemOsId: string;
      osId: string;
      unidade: string;
      percentual: number;
      valorHora: string;
    }
  > = {};
  const quantidadeDoItem: Record<string, number> = {};
  for (const o of ORDENS) {
    const contrato = contratos[o.contrato];
    const os = await prisma.ordemServico.upsert({
      where: { numero: o.numero },
      update: { status: o.status },
      create: {
        numero: o.numero,
        descricao: o.descricao,
        contratoId: contrato.id,
        unidadeId: unidadeId[o.unidade],
        inicio: dia(o.inicio),
        fim: dia(o.fim),
        status: o.status,
      },
    });
    for (const [perfil, h, alocados] of o.itens) {
      const itemContrato = contrato.itens[perfil];
      const itemOs = await prisma.itemOS.upsert({
        where: {
          ordemServicoId_itemContratoId: {
            ordemServicoId: os.id,
            itemContratoId: itemContrato.id,
          },
        },
        update: {},
        create: {
          ordemServicoId: os.id,
          itemContratoId: itemContrato.id,
          quantidadeMinutos: horas(h),
          valorHora: itemContrato.valorHora,
        },
      });
      quantidadeDoItem[itemOs.id] = itemOs.quantidadeMinutos;
      for (const usuario of alocados) {
        await prisma.alocacao.upsert({
          where: {
            itemOsId_pessoaId: {
              itemOsId: itemOs.id,
              pessoaId: pessoaId[usuario],
            },
          },
          update: {},
          create: { itemOsId: itemOs.id, pessoaId: pessoaId[usuario] },
        });
        alocacaoDe[usuario] = {
          itemOsId: itemOs.id,
          osId: os.id,
          unidade: o.unidade,
          percentual: percentualEfetivo(contrato.percentual),
          valorHora: itemContrato.valorHora,
        };
      }
    }
  }
  const gestorDa = (unidade: string) =>
    unidade === 'GINF' ? marcos : unidade === 'DTI' ? paula : base.carlaId;

  // Apontamentos.
  let n = 0;
  for (const rotina of ROTINAS) {
    const aloc = alocacaoDe[rotina.usuario];
    const pessoa = pessoaId[rotina.usuario];
    for (const [inicio, fim, quantos, saidas] of rotina.blocos) {
      const dias = diasUteis(inicio, fim).slice(0, quantos);
      for (const [i, data] of dias.entries()) {
        n += 1;
        const existe = await prisma.apontamento.findFirst({
          where: { pessoaId: pessoa, data: dia(data), entradaMinuto: horas(8) },
        });
        if (existe) continue;
        const excecao = EXCECOES[`${rotina.usuario}|${data}`];
        const saida = excecao?.saidaOriginal
          ? excecao.saidaOriginal - 1
          : saidas[i % saidas.length];
        const m = calcularMinutos(horas(8), horas(saida))!;
        const situacao: Situacao =
          excecao?.situacao ??
          (NO_PERIODO_ATUAL(data) ? 'PENDENTE' : 'VALIDADO');
        const avaliadoEm = new Date(
          dia(data).getTime() + 86_400_000 + horas(12) * 60_000,
        );
        const gestor = gestorDa(aloc.unidade);
        const avaliado =
          situacao === 'VALIDADO' ||
          situacao === 'AJUSTADO' ||
          situacao === 'RECUSADO';
        const ajustado =
          situacao === 'AJUSTADO' || situacao === 'AJUSTADO_PENDENTE';
        await prisma.apontamento.create({
          data: {
            pessoaId: pessoa,
            itemOsId: aloc.itemOsId,
            data: dia(data),
            entradaMinuto: horas(8),
            saidaMinuto: horas(saida),
            descricao: ATIVIDADES[n % ATIVIDADES.length],
            minutosAlmoco: m.almoco,
            minutosTrabalhados: m.trabalhados,
            minutosRegulares: m.regulares,
            minutosBanco: m.banco,
            minutosExtra: m.extra,
            status:
              situacao === 'RECUSADO'
                ? 'REJEITADO'
                : avaliado
                  ? 'VALIDADO'
                  : 'ENVIADO',
            ...(situacao === 'VALIDADO' || situacao === 'AJUSTADO'
              ? horasAFaturar(m.regulares, m.banco, m.extra, aloc.percentual)
              : {}),
            ...(situacao === 'RECUSADO'
              ? { motivoRejeicao: excecao!.texto }
              : {}),
            ...(avaliado ? { avaliadoPorId: gestor, avaliadoEm } : {}),
            ...(ajustado
              ? {
                  justificativaAjuste: excecao!.texto,
                  ajustadoPorId: gestor,
                  ajustadoEm: avaliadoEm,
                }
              : {}),
          },
        });
      }
    }
  }

  // Nenhum perfil de OS pode ficar com saldo negativo.
  for (const [itemOsId, quantidade] of Object.entries(quantidadeDoItem)) {
    const aloc = Object.values(alocacaoDe).find((a) => a.itemOsId === itemOsId);
    const doItem = await prisma.apontamento.findMany({ where: { itemOsId } });
    const { saldoMinutos } = saldoDoItem(
      quantidade,
      doItem,
      aloc?.percentual ?? 150,
    );
    if (saldoMinutos < 0)
      throw new Error(
        `Seed ampliado: perfil de OS ${itemOsId} ficou com saldo negativo (${saldoMinutos} min).`,
      );
  }

  // Período Outubro/Novembro 2026, já fechado pelo Diego, com o faturamento congelado.
  const ciclo = await prisma.periodoMensal.upsert({
    where: { referencia: CICLO_FECHADO.referencia },
    update: { nome: CICLO_FECHADO.nome },
    create: {
      referencia: CICLO_FECHADO.referencia,
      nome: CICLO_FECHADO.nome,
      inicio: dia(CICLO_FECHADO.inicio),
      fim: dia(CICLO_FECHADO.fim),
      status: 'FECHADO',
      fechadoEm: new Date(CICLO_FECHADO.fechadoEm),
      fechadoPorId: base.diegoId,
    },
  });
  if (ciclo.status === 'FECHADO') {
    const validados = await prisma.apontamento.findMany({
      where: {
        status: 'VALIDADO',
        data: { gte: dia(CICLO_FECHADO.inicio), lte: dia(CICLO_FECHADO.fim) },
      },
      include: { itemOs: true },
    });
    const porOs = new Map<string, typeof validados>();
    for (const a of validados) {
      const lista = porOs.get(a.itemOs.ordemServicoId) ?? [];
      lista.push(a);
      porOs.set(a.itemOs.ordemServicoId, lista);
    }
    for (const [ordemServicoId, lista] of porOs) {
      const existente = await prisma.periodoFaturamento.findUnique({
        where: {
          periodoMensalId_ordemServicoId: {
            periodoMensalId: ciclo.id,
            ordemServicoId,
          },
        },
      });
      if (existente) continue;
      const linhas = agruparFaturamento(
        lista.map((a) => ({
          pessoaId: a.pessoaId,
          itemOsId: a.itemOsId,
          minutosRegulares: a.minutosRegulares,
          minutosBanco: a.minutosBanco,
          minutosExtra: a.minutosExtra,
          minutosFaturaveis: a.minutosFaturaveis ?? 0,
          valorHora: String(a.itemOs.valorHora),
        })),
      );
      const periodo = await prisma.periodoFaturamento.create({
        data: {
          periodoMensalId: ciclo.id,
          ordemServicoId,
          status: 'FECHADO',
          fechadoEm: new Date(CICLO_FECHADO.fechadoEm),
          fechadoPorId: base.diegoId,
          minutosTotal: linhas.reduce((s, l) => s + l.minutosFaturaveis, 0),
          valorTotal: emReais(
            linhas.reduce((s, l) => s + emCentavos(l.valor), 0),
          ),
          linhas: { create: linhas },
        },
      });
      await prisma.apontamento.updateMany({
        where: { id: { in: lista.map((a) => a.id) } },
        data: { periodoFaturamentoId: periodo.id },
      });
    }
  }

  return PESSOAS.filter((p) => p.ativo !== false).map((p) => p.email);
}
