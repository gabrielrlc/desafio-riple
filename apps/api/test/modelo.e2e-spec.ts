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
});
