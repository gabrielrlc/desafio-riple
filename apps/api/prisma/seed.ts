// Dados fictícios de exemplo, iguais aos do protótipo v2. Nenhum dado real:
// nomes, e-mails, CPFs e CNPJ são inventados (os CPFs nem têm dígito
// verificador válido, de propósito). Pode rodar várias vezes: usa upsert.
//
//   npm run db:seed        (na raiz)   ou   npx prisma db seed   (em apps/api)
//
// Senha de todos os usuários de exemplo: riple123

import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { Perfil } from '../src/generated/prisma/enums.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { semearAmpliado } from './seed-ampliado.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL']! }),
});

const SENHA_EXEMPLO = 'riple123';
const horas = (h: number) => h * 60;
const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

async function main() {
  const senhaHash = await gerarHashSenha(SENHA_EXEMPLO);

  const diretoria = await prisma.unidade.upsert({
    where: { sigla: 'DTI' },
    update: {},
    create: { nome: 'Diretoria de Tecnologia', sigla: 'DTI' },
  });
  const gerencia = await prisma.unidade.upsert({
    where: { sigla: 'GSIS' },
    update: {},
    create: {
      nome: 'Gerência de Sistemas',
      sigla: 'GSIS',
      paiId: diretoria.id,
    },
  });

  const fornecedor = await prisma.fornecedor.upsert({
    where: { cnpj: '11111111000111' },
    update: {},
    create: { razaoSocial: 'Alfa Tecnologia Ltda', cnpj: '11111111000111' },
  });

  // Mesmas pessoas do protótipo v4, com e-mail de exemplo (D34). CPFs inválidos de propósito.
  const pessoas = [
    {
      nome: 'Diego Moreira',
      email: 'diego.moreira@exemplo.dev',
      cpf: '00000000001',
      perfis: [Perfil.ADMIN],
    },
    {
      nome: 'Carla Mendes',
      email: 'carla.mendes@exemplo.dev',
      cpf: '00000000002',
      perfis: [Perfil.GESTOR],
      unidadeId: gerencia.id,
    },
    {
      nome: 'Ana Ribeiro',
      email: 'ana.ribeiro@exemplo.dev',
      cpf: '00000000003',
      perfis: [Perfil.ATE],
      fornecedorId: fornecedor.id,
    },
    {
      nome: 'Bruno Castro',
      email: 'bruno.castro@exemplo.dev',
      cpf: '00000000004',
      perfis: [Perfil.ATE],
      fornecedorId: fornecedor.id,
    },
  ];
  const porEmail: Record<string, string> = {};
  for (const p of pessoas) {
    const pessoa = await prisma.pessoa.upsert({
      // Pelo CPF: rodar o seed de novo atualiza nome e e-mail de bancos antigos,
      // devolve a senha de exemplo e reativa a pessoa.
      where: { cpf: p.cpf },
      update: { ...p, senhaHash, ativo: true },
      create: { ...p, senhaHash },
    });
    porEmail[p.email] = pessoa.id;
  }

  const contrato = await prisma.contrato.upsert({
    where: { numero: 'CT-001/2026' },
    update: {},
    create: {
      numero: 'CT-001/2026',
      objeto: 'Desenvolvimento e manutenção de sistemas',
      fornecedorId: fornecedor.id,
      inicio: dia('2026-01-01'),
      fim: dia('2026-12-31'),
    },
  });

  const itensContrato = [
    {
      descricao: 'Analista de sistemas pleno',
      quantidadeMinutos: horas(2000),
      valorHora: '100.00',
    },
    {
      descricao: 'Desenvolvedor sênior',
      quantidadeMinutos: horas(1500),
      valorHora: '120.00',
    },
  ];
  const itemPorDescricao: Record<string, { id: string; valorHora: string }> =
    {};
  for (const item of itensContrato) {
    const existente = await prisma.itemContrato.findFirst({
      where: { contratoId: contrato.id, descricao: item.descricao },
    });
    const salvo =
      existente ??
      (await prisma.itemContrato.create({
        data: { ...item, contratoId: contrato.id },
      }));
    itemPorDescricao[item.descricao] = {
      id: salvo.id,
      valorHora: item.valorHora,
    };
  }

  const os = await prisma.ordemServico.upsert({
    where: { numero: 'OS 0001/2026' },
    update: {
      inicio: dia('2026-11-01'),
      fim: dia('2026-12-31'),
      status: 'ATIVA',
    },
    create: {
      numero: 'OS 0001/2026',
      descricao: 'Evolução do sistema de atendimento',
      contratoId: contrato.id,
      unidadeId: gerencia.id,
      inicio: dia('2026-11-01'),
      fim: dia('2026-12-31'),
    },
  });

  const itensOs = [
    {
      descricao: 'Analista de sistemas pleno',
      minutos: horas(60),
      alocados: ['ana.ribeiro@exemplo.dev'],
    },
    {
      descricao: 'Desenvolvedor sênior',
      minutos: horas(20),
      alocados: ['bruno.castro@exemplo.dev'],
    },
  ];
  const itemOsPorEmail: Record<string, string> = {};
  for (const item of itensOs) {
    const itemContrato = itemPorDescricao[item.descricao];
    const itemOs = await prisma.itemOS.upsert({
      where: {
        ordemServicoId_itemContratoId: {
          ordemServicoId: os.id,
          itemContratoId: itemContrato.id,
        },
      },
      update: { quantidadeMinutos: item.minutos },
      create: {
        ordemServicoId: os.id,
        itemContratoId: itemContrato.id,
        quantidadeMinutos: item.minutos,
        valorHora: itemContrato.valorHora,
      },
    });
    for (const email of item.alocados) {
      itemOsPorEmail[email] = itemOs.id;
      await prisma.alocacao.upsert({
        where: {
          itemOsId_pessoaId: { itemOsId: itemOs.id, pessoaId: porEmail[email] },
        },
        update: {},
        create: { itemOsId: itemOs.id, pessoaId: porEmail[email] },
      });
    }
  }

  // Ciclo do dia 21 ao dia 20, como no protótipo v2.
  const ciclos = [
    {
      referencia: '2026-11',
      nome: 'Novembro/Dezembro 2026',
      inicio: '2026-11-21',
      fim: '2026-12-20',
    },
    {
      referencia: '2026-12',
      nome: 'Dezembro 2026/Janeiro 2027',
      inicio: '2026-12-21',
      fim: '2027-01-20',
    },
  ];
  for (const ciclo of ciclos) {
    const periodoMensal = await prisma.periodoMensal.upsert({
      where: { referencia: ciclo.referencia },
      update: { nome: ciclo.nome },
      create: {
        referencia: ciclo.referencia,
        nome: ciclo.nome,
        inicio: dia(ciclo.inicio),
        fim: dia(ciclo.fim),
      },
    });
    await prisma.periodoFaturamento.upsert({
      where: {
        periodoMensalId_ordemServicoId: {
          periodoMensalId: periodoMensal.id,
          ordemServicoId: os.id,
        },
      },
      update: {},
      create: { periodoMensalId: periodoMensal.id, ordemServicoId: os.id },
    });
  }

  // Apontamentos do protótipo v4. Minutos pela regra (AP-08, AP-09, D24):
  // 8h às 17h = 9h corridas - 1h de almoço = 8h regulares;
  // 8h às 19h = 11h corridas - 1h de almoço = 8h regulares + 2h de banco.
  const carla = porEmail['carla.mendes@exemplo.dev'];
  const apontamentos = [
    {
      email: 'ana.ribeiro@exemplo.dev',
      data: '2026-12-01',
      saida: 17,
      descricao: 'Levantamento de requisitos do módulo de cadastro',
      validado: true,
    },
    {
      email: 'ana.ribeiro@exemplo.dev',
      data: '2026-12-02',
      saida: 17,
      descricao: 'Modelagem das telas de cadastro',
      validado: true,
    },
    {
      email: 'ana.ribeiro@exemplo.dev',
      data: '2026-12-03',
      saida: 19,
      descricao: 'Revisão das regras de saldo com a gestão',
      validado: false,
    },
    {
      email: 'bruno.castro@exemplo.dev',
      data: '2026-12-01',
      saida: 17,
      descricao: 'Implementação da API de contratos',
      validado: true,
    },
    {
      email: 'bruno.castro@exemplo.dev',
      data: '2026-12-02',
      saida: 17,
      descricao: 'Testes automatizados da API de contratos',
      validado: false,
    },
  ];
  for (const a of apontamentos) {
    const pessoaId = porEmail[a.email];
    const existe = await prisma.apontamento.findFirst({
      where: { pessoaId, data: dia(a.data), entradaMinuto: horas(8) },
    });
    if (existe) continue;
    const trabalhados = horas(a.saida - 8) - 60;
    const regulares = Math.min(trabalhados, horas(8));
    const banco = Math.min(trabalhados - regulares, horas(2));
    await prisma.apontamento.create({
      data: {
        pessoaId,
        itemOsId: itemOsPorEmail[a.email],
        data: dia(a.data),
        entradaMinuto: horas(8),
        saidaMinuto: horas(a.saida),
        descricao: a.descricao,
        minutosAlmoco: 60,
        minutosTrabalhados: trabalhados,
        minutosRegulares: regulares,
        minutosBanco: banco,
        minutosExtra: trabalhados - regulares - banco,
        ...(a.validado
          ? {
              status: 'VALIDADO' as const,
              percentualExtra: 150,
              minutosFaturaveis: regulares + banco,
              avaliadoPorId: carla,
              avaliadoEm: new Date('2026-12-04T12:00:00Z'),
            }
          : {}),
      },
    });
  }

  // Volume e todas as situações, sem mexer no roteiro da demo acima.
  const outros = await semearAmpliado(prisma, {
    senhaHash,
    diretoriaId: diretoria.id,
    gerenciaId: gerencia.id,
    alfaId: fornecedor.id,
    contratoAlfaId: contrato.id,
    diegoId: porEmail['diego.moreira@exemplo.dev'],
    carlaId: carla,
  });

  console.log(
    `Seed concluído. Usuários da demo: ${pessoas.map((p) => p.email).join(', ')}; mais ${outros.length} ativos no seed ampliado (senha ${SENHA_EXEMPLO} para todos).`,
  );
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
