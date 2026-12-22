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
    create: { nome: 'Gerência de Sistemas', sigla: 'GSIS', paiId: diretoria.id },
  });

  const fornecedor = await prisma.fornecedor.upsert({
    where: { cnpj: '11111111000111' },
    update: {},
    create: { razaoSocial: 'Alfa Tecnologia Ltda', cnpj: '11111111000111' },
  });

  const pessoas = [
    { nome: 'Ana Administradora', email: 'admin@exemplo.dev', cpf: '00000000001', perfis: [Perfil.ADMIN] },
    { nome: 'Gustavo Gestor', email: 'gestor@exemplo.dev', cpf: '00000000002', perfis: [Perfil.GESTOR], unidadeId: gerencia.id },
    { nome: 'Paula Profissional', email: 'paula@exemplo.dev', cpf: '00000000003', perfis: [Perfil.ATE], fornecedorId: fornecedor.id },
    { nome: 'Pedro Profissional', email: 'pedro@exemplo.dev', cpf: '00000000004', perfis: [Perfil.ATE], fornecedorId: fornecedor.id },
  ];
  const porEmail: Record<string, string> = {};
  for (const p of pessoas) {
    const pessoa = await prisma.pessoa.upsert({
      where: { email: p.email },
      // Rodar o seed de novo sempre devolve a senha de exemplo e reativa a pessoa.
      update: { senhaHash, ativo: true, perfis: p.perfis },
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
    { descricao: 'Analista de sistemas pleno', quantidadeMinutos: horas(2000), valorHora: '100.00' },
    { descricao: 'Desenvolvedor sênior', quantidadeMinutos: horas(1500), valorHora: '120.00' },
  ];
  const itemPorDescricao: Record<string, { id: string; valorHora: string }> = {};
  for (const item of itensContrato) {
    const existente = await prisma.itemContrato.findFirst({
      where: { contratoId: contrato.id, descricao: item.descricao },
    });
    const salvo = existente ?? (await prisma.itemContrato.create({ data: { ...item, contratoId: contrato.id } }));
    itemPorDescricao[item.descricao] = { id: salvo.id, valorHora: item.valorHora };
  }

  const os = await prisma.ordemServico.upsert({
    where: { numero: 'OS 0001/2026' },
    update: {},
    create: {
      numero: 'OS 0001/2026',
      descricao: 'Evolução do sistema de atendimento',
      contratoId: contrato.id,
      unidadeId: gerencia.id,
      inicio: dia('2026-11-01'),
      fim: dia('2027-03-31'),
    },
  });

  const itensOs = [
    { descricao: 'Analista de sistemas pleno', minutos: horas(320), alocados: ['paula@exemplo.dev'] },
    { descricao: 'Desenvolvedor sênior', minutos: horas(160), alocados: ['pedro@exemplo.dev'] },
  ];
  for (const item of itensOs) {
    const itemContrato = itemPorDescricao[item.descricao];
    const itemOs = await prisma.itemOS.upsert({
      where: { ordemServicoId_itemContratoId: { ordemServicoId: os.id, itemContratoId: itemContrato.id } },
      update: {},
      create: {
        ordemServicoId: os.id,
        itemContratoId: itemContrato.id,
        quantidadeMinutos: item.minutos,
        valorHora: itemContrato.valorHora,
      },
    });
    for (const email of item.alocados) {
      await prisma.alocacao.upsert({
        where: { itemOsId_pessoaId: { itemOsId: itemOs.id, pessoaId: porEmail[email] } },
        update: {},
        create: { itemOsId: itemOs.id, pessoaId: porEmail[email] },
      });
    }
  }

  // Ciclo do dia 21 ao dia 20, como no protótipo v2.
  const ciclos = [
    { referencia: '2026-11', inicio: '2026-11-21', fim: '2026-12-20' },
    { referencia: '2026-12', inicio: '2026-12-21', fim: '2027-01-20' },
  ];
  for (const ciclo of ciclos) {
    const periodoMensal = await prisma.periodoMensal.upsert({
      where: { referencia: ciclo.referencia },
      update: {},
      create: { referencia: ciclo.referencia, inicio: dia(ciclo.inicio), fim: dia(ciclo.fim) },
    });
    await prisma.periodoFaturamento.upsert({
      where: { periodoMensalId_ordemServicoId: { periodoMensalId: periodoMensal.id, ordemServicoId: os.id } },
      update: {},
      create: { periodoMensalId: periodoMensal.id, ordemServicoId: os.id },
    });
  }

  console.log(`Seed concluído. Usuários: ${pessoas.map((p) => p.email).join(', ')} (senha ${SENHA_EXEMPLO}).`);
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
