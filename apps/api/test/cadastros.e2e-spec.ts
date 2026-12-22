import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Exige o Postgres no ar com as migrations aplicadas.
describe('Cadastros (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let admin: string;
  let ate: string;
  const SENHA = 'senha-de-teste';
  const CNPJ = '11222333000181';
  const CNPJ_INATIVO = '45723174000110';
  const CPF_NOVO = '52998224725';
  const CPFS_LOGIN = ['00000000081', '00000000082'];
  const NUMERO = 'CT-E2E-CAD';

  const http = () => request(app.getHttpServer());
  const comoAdmin = (r: request.Test) =>
    r.set('Authorization', `Bearer ${admin}`);

  async function limpar() {
    await prisma.itemContrato.deleteMany({
      where: { contrato: { numero: { startsWith: NUMERO } } },
    });
    await prisma.contrato.deleteMany({
      where: { numero: { startsWith: NUMERO } },
    });
    await prisma.pessoa.deleteMany({
      where: { cpf: { in: [...CPFS_LOGIN, CPF_NOVO] } },
    });
    await prisma.fornecedor.deleteMany({
      where: { cnpj: { in: [CNPJ, CNPJ_INATIVO] } },
    });
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    prisma = app.get(PrismaService);
    await limpar();
    const senhaHash = await gerarHashSenha(SENHA);
    await prisma.pessoa.createMany({
      data: [
        {
          nome: 'Admin Cad',
          email: 'admin.cad@exemplo.dev',
          cpf: CPFS_LOGIN[0],
          senhaHash,
          perfis: ['ADMIN'],
        },
        {
          nome: 'Ate Cad',
          email: 'ate.cad@exemplo.dev',
          cpf: CPFS_LOGIN[1],
          senhaHash,
          perfis: ['ATE'],
        },
      ],
    });
    const login = async (email: string) =>
      (await http().post('/api/acesso/login').send({ email, senha: SENHA }))
        .body.token as string;
    admin = await login('admin.cad@exemplo.dev');
    ate = await login('ate.cad@exemplo.dev');
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it('só o Administrador cria: Profissional recebe 403', async () => {
    await http()
      .post('/api/fornecedores')
      .set('Authorization', `Bearer ${ate}`)
      .send({})
      .expect(403);
  });

  it('CAD-02: cria fornecedor com CNPJ mascarado e grava só os dígitos', async () => {
    const res = await comoAdmin(http().post('/api/fornecedores'))
      .send({ razaoSocial: 'Beta Sistemas Ltda', cnpj: '11.222.333/0001-81' })
      .expect(201);
    expect(res.body).toMatchObject({ cnpj: CNPJ, ativo: true });
  });

  it('CAD-02: CNPJ inválido dá 400 e CNPJ repetido dá 409', async () => {
    const invalido = await comoAdmin(http().post('/api/fornecedores'))
      .send({ razaoSocial: 'Gama Ltda', cnpj: '11222333000182' })
      .expect(400);
    expect(invalido.body.message).toContain('CNPJ inválido.');
    const repetido = await comoAdmin(http().post('/api/fornecedores'))
      .send({ razaoSocial: 'Outra Ltda', cnpj: CNPJ })
      .expect(409);
    expect(repetido.body.message).toBe('Já existe fornecedor com este CNPJ.');
  });

  it('CAD-04, CAD-05, CAD-08: cria contrato e devolve totais e percentual efetivo', async () => {
    const fornecedor = await prisma.fornecedor.findUniqueOrThrow({
      where: { cnpj: CNPJ },
    });
    const res = await comoAdmin(http().post('/api/contratos'))
      .send({
        numero: NUMERO,
        objeto: 'Testes e dados',
        fornecedorId: fornecedor.id,
        inicio: '2026-01-01',
        fim: '2026-12-31',
        itens: [
          {
            descricao: 'Analista de testes',
            quantidadeMinutos: 60_000,
            valorHora: '90.00',
          },
          {
            descricao: 'Analista de dados',
            quantidadeMinutos: 48_000,
            valorHora: 110,
          },
        ],
      })
      .expect(201);
    expect(res.body).toMatchObject({
      numero: NUMERO,
      inicio: '2026-01-01',
      percentualHoraExtra: null,
      percentualEfetivo: 150,
      capacidadeMinutos: 108_000,
      valorTotal: '178000.00',
    });
    expect(res.body.itens).toHaveLength(2);
    expect(res.body.itens[0]).toMatchObject({
      reservadoMinutos: 0,
      disponivelMinutos: res.body.itens[0].quantidadeMinutos,
    });

    const lista = await comoAdmin(http().get('/api/contratos')).expect(200);
    expect(
      lista.body.some((c: { numero: string }) => c.numero === NUMERO),
    ).toBe(true);
  });

  it('CAD-04: número repetido dá 409; vigência invertida e percentual 99 dão 400', async () => {
    const fornecedor = await prisma.fornecedor.findUniqueOrThrow({
      where: { cnpj: CNPJ },
    });
    const base = {
      objeto: 'x',
      fornecedorId: fornecedor.id,
      inicio: '2026-01-01',
      fim: '2026-12-31',
      itens: [{ descricao: 'A', quantidadeMinutos: 60, valorHora: '1.00' }],
    };
    await comoAdmin(http().post('/api/contratos'))
      .send({ ...base, numero: NUMERO })
      .expect(409);
    const ruim = await comoAdmin(http().post('/api/contratos'))
      .send({
        ...base,
        numero: `${NUMERO}-2`,
        inicio: '2026-12-31',
        fim: '2026-01-01',
        percentualHoraExtra: 99,
      })
      .expect(400);
    expect(ruim.body.message).toContain(
      'O fim da vigência deve ser depois do início.',
    );
    expect(ruim.body.message).toContain(
      'O percentual da hora extra não pode ser menor que 100%.',
    );
  });

  it('CAD-04: fornecedor inativo não recebe contrato', async () => {
    const inativo = await prisma.fornecedor.create({
      data: { razaoSocial: 'Inativa Ltda', cnpj: CNPJ_INATIVO, ativo: false },
    });
    const res = await comoAdmin(http().post('/api/contratos'))
      .send({
        numero: `${NUMERO}-3`,
        objeto: 'x',
        fornecedorId: inativo.id,
        inicio: '2026-01-01',
        fim: '2026-12-31',
        itens: [{ descricao: 'A', quantidadeMinutos: 60, valorHora: '1.00' }],
      })
      .expect(400);
    expect(res.body.message).toContain('O fornecedor precisa estar ativo.');
  });

  it('AC-10: Profissional sem fornecedor dá 400', async () => {
    const res = await comoAdmin(http().post('/api/pessoas'))
      .send({
        nome: 'Nova Pessoa',
        email: 'nova@exemplo.dev',
        cpf: CPF_NOVO,
        senha: 'segredo1',
        perfis: ['ATE'],
      })
      .expect(400);
    expect(res.body.message).toContain('Profissional precisa de fornecedor.');
  });

  it('CAD-01: cria pessoa, que consegue entrar; CPF repetido dá 409', async () => {
    const fornecedor = await prisma.fornecedor.findUniqueOrThrow({
      where: { cnpj: CNPJ },
    });
    const res = await comoAdmin(http().post('/api/pessoas'))
      .send({
        nome: 'Nova Pessoa',
        email: 'Nova@Exemplo.dev',
        cpf: '529.982.247-25',
        senha: 'segredo1',
        perfis: ['ATE'],
        fornecedorId: fornecedor.id,
      })
      .expect(201);
    expect(res.body).toMatchObject({
      email: 'nova@exemplo.dev',
      cpf: CPF_NOVO,
      perfis: ['ATE'],
    });
    expect(res.body).not.toHaveProperty('senhaHash');

    await http()
      .post('/api/acesso/login')
      .send({ email: 'nova@exemplo.dev', senha: 'segredo1' })
      .expect(200);

    await comoAdmin(http().post('/api/pessoas'))
      .send({
        nome: 'Outra',
        email: 'outra@exemplo.dev',
        cpf: CPF_NOVO,
        senha: 'segredo1',
        perfis: ['ADMIN'],
      })
      .expect(409);
  });

  it('lista unidades para o formulário de pessoa', async () => {
    const res = await comoAdmin(http().get('/api/unidades')).expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
