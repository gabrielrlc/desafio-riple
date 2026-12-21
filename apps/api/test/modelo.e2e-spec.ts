import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';

// Confere, no Postgres de verdade, as restrições da migration "restricoes".
// Exige o banco no ar com as migrations aplicadas (npm run db:up + db:migrate).
describe('Modelo de dados: restrições do banco', () => {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env['DATABASE_URL']! }),
  });
  const cnpj = '99999999000199';
  let fornecedorId: string;

  beforeAll(async () => {
    await prisma.fornecedor.deleteMany({ where: { cnpj } });
    const fornecedor = await prisma.fornecedor.create({
      data: { razaoSocial: 'Fornecedor de Teste Ltda', cnpj },
    });
    fornecedorId = fornecedor.id;
  });

  afterAll(async () => {
    await prisma.apontamento.deleteMany({ where: { itemOs: { ordemServico: { contrato: { fornecedorId } } } } });
    await prisma.itemOS.deleteMany({ where: { ordemServico: { contrato: { fornecedorId } } } });
    await prisma.ordemServico.deleteMany({ where: { contrato: { fornecedorId } } });
    await prisma.pessoa.deleteMany({ where: { cpf: '00000000098' } });
    await prisma.unidade.deleteMany({ where: { sigla: 'TESTE-AP' } });
    await prisma.itemContrato.deleteMany({ where: { contrato: { fornecedorId } } });
    await prisma.contrato.deleteMany({ where: { fornecedorId } });
    await prisma.fornecedor.deleteMany({ where: { cnpj } });
    await prisma.$disconnect();
  });

  it('CAD-04: recusa contrato com fim antes do início', async () => {
    await expect(
      prisma.contrato.create({
        data: {
          numero: 'CT-TESTE-VIGENCIA',
          objeto: 'teste',
          fornecedorId,
          inicio: new Date('2026-12-31'),
          fim: new Date('2026-01-01'),
        },
      }),
    ).rejects.toThrow(/contratos_vigencia_ck/);
  });

  it('CAD-05: recusa grupo de itens com valor, e item comum sem quantidade', async () => {
    const contrato = await prisma.contrato.create({
      data: {
        numero: 'CT-TESTE-ITENS',
        objeto: 'teste',
        fornecedorId,
        inicio: new Date('2026-01-01'),
        fim: new Date('2026-12-31'),
      },
    });
    await expect(
      prisma.itemContrato.create({
        data: { contratoId: contrato.id, descricao: 'Grupo', ehGrupo: true, valorHora: '10.00' },
      }),
    ).rejects.toThrow(/itens_contrato_grupo_ck/);
    await expect(
      prisma.itemContrato.create({
        data: { contratoId: contrato.id, descricao: 'Item', valorHora: '10.00' },
      }),
    ).rejects.toThrow(/itens_contrato_grupo_ck/);
  });

  it('AC-02: recusa pessoa sem nenhum perfil', async () => {
    await expect(
      prisma.pessoa.create({
        data: { nome: 'Sem Perfil', cpf: '00000000099', email: 'sem.perfil@exemplo.dev', senhaHash: 'x', perfis: [] },
      }),
    ).rejects.toThrow(/pessoas_perfis_ck/);
  });

  it('CAD-02: recusa CNPJ repetido', async () => {
    await expect(
      prisma.fornecedor.create({ data: { razaoSocial: 'Outro', cnpj } }),
    ).rejects.toThrow(/Unique constraint/i);
  });

  it('D28: recusa percentual de hora extra abaixo de 100% (vazio vale 150%)', async () => {
    await expect(
      prisma.contrato.create({
        data: {
          numero: 'CT-TESTE-PERC',
          objeto: 'teste',
          fornecedorId,
          inicio: new Date('2026-01-01'),
          fim: new Date('2026-12-31'),
          percentualHoraExtra: 90,
        },
      }),
    ).rejects.toThrow(/contratos_percentual_extra_ck/);
  });

  it('D24: percentual e faturáveis só existem no apontamento validado', async () => {
    const contrato = await prisma.contrato.create({
      data: {
        numero: 'CT-TESTE-AP',
        objeto: 'teste',
        fornecedorId,
        inicio: new Date('2026-01-01'),
        fim: new Date('2026-12-31'),
        itens: { create: { descricao: 'Item', quantidadeMinutos: 6000, valorHora: '10.00' } },
      },
      include: { itens: true },
    });
    const unidade = await prisma.unidade.create({ data: { nome: 'Unidade de teste', sigla: 'TESTE-AP' } });
    const pessoa = await prisma.pessoa.create({
      data: { nome: 'Pessoa de teste', cpf: '00000000098', email: 'teste.ap@exemplo.dev', senhaHash: 'x', perfis: ['ATE'] },
    });
    const os = await prisma.ordemServico.create({
      data: {
        numero: 'OS-TESTE-AP',
        descricao: 'teste',
        contratoId: contrato.id,
        unidadeId: unidade.id,
        inicio: new Date('2026-01-01'),
        fim: new Date('2026-12-31'),
        itens: { create: { itemContratoId: contrato.itens[0]!.id, quantidadeMinutos: 6000, valorHora: '10.00' } },
      },
      include: { itens: true },
    });
    // 8h às 20h com 1h de almoço: 8h regulares, 2h de banco, 1h de extra a 150%.
    const base = {
      pessoaId: pessoa.id,
      itemOsId: os.itens[0]!.id,
      data: new Date('2026-12-21'),
      entradaMinuto: 480,
      saidaMinuto: 1200,
      descricao: 'teste',
      minutosAlmoco: 60,
      minutosTrabalhados: 660,
      minutosRegulares: 480,
      minutosBanco: 120,
      minutosExtra: 60,
    };

    await expect(prisma.apontamento.create({ data: base })).resolves.toMatchObject({
      status: 'ENVIADO',
      minutosFaturaveis: null,
    });
    await expect(
      prisma.apontamento.create({ data: { ...base, percentualExtra: 150, minutosFaturaveis: 690 } }),
    ).rejects.toThrow(/apontamentos_validacao_ck/);
    await expect(
      prisma.apontamento.create({ data: { ...base, status: 'VALIDADO' } }),
    ).rejects.toThrow(/apontamentos_validacao_ck/);
  });
});
