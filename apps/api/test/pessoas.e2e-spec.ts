import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// C1: editar e inativar pessoa. Exige o Postgres no ar com as migrations.
describe('Pessoas: editar e inativar (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const SENHA = 'senha-de-teste';
  const PREFIXO = 'E2E-PES';
  const CNPJS = ['00000000000951', '00000000000952'];
  const CPFS = ['00000000051', '00000000052', '00000000053', '00000000054'];
  const token: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const como = (quem: string, r: request.Test) =>
    r.set('Authorization', `Bearer ${token[quem]}`);
  const dia = (s: string) => new Date(`${s}T00:00:00Z`);
  const login = (email: string, senha = SENHA) =>
    http().post('/api/acesso/login').send({ email, senha });

  async function limpar() {
    const os = { numero: { startsWith: PREFIXO } };
    await prisma.alocacao.deleteMany({
      where: { itemOs: { ordemServico: os } },
    });
    await prisma.itemOS.deleteMany({ where: { ordemServico: os } });
    await prisma.ordemServico.deleteMany({ where: os });
    await prisma.itemContrato.deleteMany({
      where: { contrato: { numero: { startsWith: PREFIXO } } },
    });
    await prisma.contrato.deleteMany({
      where: { numero: { startsWith: PREFIXO } },
    });
    await prisma.pessoa.deleteMany({ where: { cpf: { in: CPFS } } });
    await prisma.fornecedor.deleteMany({ where: { cnpj: { in: CNPJS } } });
    await prisma.unidade.deleteMany({
      where: { sigla: { startsWith: PREFIXO } },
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

    const unidade = await prisma.unidade.create({
      data: { nome: 'Unidade E2E Pessoas', sigla: `${PREFIXO}-UN` },
    });
    ids.unidade = unidade.id;
    const [f1, f2] = await Promise.all(
      CNPJS.map((cnpj, i) =>
        prisma.fornecedor.create({
          data: { razaoSocial: `Fornecedor E2E Pessoas ${i}`, cnpj },
        }),
      ),
    );
    ids.f1 = f1.id;
    ids.f2 = f2.id;
    const senhaHash = await gerarHashSenha(SENHA);
    const pessoas = [
      { chave: 'admin', perfis: ['ADMIN'] as const },
      { chave: 'gestor', perfis: ['GESTOR'] as const, unidadeId: unidade.id },
      { chave: 'ana', perfis: ['ATE'] as const, fornecedorId: f1.id },
      { chave: 'bia', perfis: ['ATE'] as const, fornecedorId: f1.id },
    ];
    for (const [i, p] of pessoas.entries()) {
      const criada = await prisma.pessoa.create({
        data: {
          nome: `Pessoa ${p.chave}`,
          email: `${p.chave}.pes@exemplo.dev`,
          cpf: CPFS[i],
          senhaHash,
          perfis: [...p.perfis],
          unidadeId: p.unidadeId ?? null,
          fornecedorId: p.fornecedorId ?? null,
        },
      });
      ids[p.chave] = criada.id;
      token[p.chave] = (await login(`${p.chave}.pes@exemplo.dev`)).body
        .token as string;
    }

    // Ana alocada numa OS ativa; Bia só numa OS encerrada.
    const contrato = await prisma.contrato.create({
      data: {
        numero: `${PREFIXO}-CT`,
        objeto: 'Teste',
        fornecedorId: f1.id,
        inicio: dia('2025-01-01'),
        fim: dia('2025-12-31'),
        itens: {
          create: [
            { descricao: 'Analista', quantidadeMinutos: 6000, valorHora: '1' },
          ],
        },
      },
      include: { itens: true },
    });
    for (const [n, status, pessoa] of [
      ['0001', 'ATIVA', ids.ana],
      ['0002', 'ENCERRADA', ids.bia],
    ] as const) {
      await prisma.ordemServico.create({
        data: {
          numero: `${PREFIXO} ${n}/2025`,
          descricao: 'OS de teste',
          status,
          contratoId: contrato.id,
          unidadeId: unidade.id,
          inicio: dia('2025-01-01'),
          fim: dia('2025-03-31'),
          itens: {
            create: [
              {
                itemContratoId: contrato.itens[0].id,
                quantidadeMinutos: 600,
                valorHora: '1',
                alocacoes: { create: [{ pessoaId: pessoa }] },
              },
            ],
          },
        },
      });
    }
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  const corpo = (extra: Record<string, unknown> = {}) => ({
    nome: 'Pessoa gestor',
    email: 'gestor.pes@exemplo.dev',
    perfis: ['GESTOR'],
    unidadeId: ids.unidade,
    ...extra,
  });

  it('C1: só o administrador edita e inativa: 403', async () => {
    await como('gestor', http().put(`/api/pessoas/${ids.bia}`))
      .send(corpo())
      .expect(403);
    await como('ana', http().patch(`/api/pessoas/${ids.bia}/situacao`))
      .send({ ativo: false })
      .expect(403);
  });

  it('C1: edita nome e e-mail; e-mail repetido dá 409', async () => {
    const res = await como('admin', http().put(`/api/pessoas/${ids.gestor}`))
      .send(
        corpo({ nome: 'Gestor Renomeado', email: 'Gestor.Pes@Exemplo.dev' }),
      )
      .expect(200);
    expect(res.body).toMatchObject({
      nome: 'Gestor Renomeado',
      email: 'gestor.pes@exemplo.dev',
      unidade: { id: ids.unidade },
    });
    await como('admin', http().put(`/api/pessoas/${ids.gestor}`))
      .send(corpo({ email: 'ana.pes@exemplo.dev' }))
      .expect(409);
  });

  it('C1: ao tirar o perfil Gestor, a unidade sai; CAD-01 vale na edição', async () => {
    const res = await como('admin', http().put(`/api/pessoas/${ids.gestor}`))
      .send(corpo({ perfis: ['ADMIN'] }))
      .expect(200);
    expect(res.body).toMatchObject({ perfis: ['ADMIN'], unidade: null });
    const erro = await como('admin', http().put(`/api/pessoas/${ids.gestor}`))
      .send(corpo({ nome: 'Ge' }))
      .expect(400);
    expect(erro.body.message).toContain(
      'O nome precisa ter ao menos 3 letras.',
    );
    await como('admin', http().put(`/api/pessoas/${ids.gestor}`))
      .send(corpo())
      .expect(200);
  });

  it('AC-04: o administrador não muda os próprios perfis', async () => {
    const erro = await como('admin', http().put(`/api/pessoas/${ids.admin}`))
      .send({
        nome: 'Pessoa admin',
        email: 'admin.pes@exemplo.dev',
        perfis: ['ADMIN', 'GESTOR'],
        unidadeId: ids.unidade,
      })
      .expect(400);
    expect(erro.body.message).toBe(
      'Você não altera o seu próprio perfil: peça a outro administrador.',
    );
    await como('admin', http().put(`/api/pessoas/${ids.admin}`))
      .send({
        nome: 'Admin Renomeado',
        email: 'admin.pes@exemplo.dev',
        perfis: ['ADMIN'],
      })
      .expect(200);
  });

  it('C1: alocada em OS ativa não troca de fornecedor; só em OS encerrada, troca', async () => {
    const erro = await como('admin', http().put(`/api/pessoas/${ids.ana}`))
      .send({
        nome: 'Pessoa ana',
        email: 'ana.pes@exemplo.dev',
        perfis: ['ATE'],
        fornecedorId: ids.f2,
      })
      .expect(400);
    expect(erro.body.message).toBe(
      'Pessoa ana está alocada em ordem de serviço. Remova a alocação antes de trocar o perfil ou o fornecedor.',
    );
    const ok = await como('admin', http().put(`/api/pessoas/${ids.bia}`))
      .send({
        nome: 'Pessoa bia',
        email: 'bia.pes@exemplo.dev',
        perfis: ['ATE'],
        fornecedorId: ids.f2,
      })
      .expect(200);
    expect(ok.body.fornecedor).toMatchObject({ id: ids.f2 });
  });

  it('C1: inativada não entra e perde a sessão; reativada volta a entrar', async () => {
    const res = await como(
      'admin',
      http().patch(`/api/pessoas/${ids.bia}/situacao`),
    )
      .send({ ativo: false })
      .expect(200);
    expect(res.body.ativo).toBe(false);
    const recusa = await login('bia.pes@exemplo.dev').expect(401);
    expect(recusa.body.message).toBe(
      'Usuário desativado. Procure o administrador.',
    );
    await como('bia', http().get('/api/apontamentos')).expect(401);
    await como('admin', http().patch(`/api/pessoas/${ids.bia}/situacao`))
      .send({ ativo: true })
      .expect(200);
    await login('bia.pes@exemplo.dev').expect(200);
  });

  it('AC-04: o administrador não se inativa', async () => {
    const erro = await como(
      'admin',
      http().patch(`/api/pessoas/${ids.admin}/situacao`),
    )
      .send({ ativo: false })
      .expect(400);
    expect(erro.body.message).toBe('Você não pode inativar a si mesmo.');
  });

  it('C1: pessoa inexistente dá 404', async () => {
    await como(
      'admin',
      http().patch(
        '/api/pessoas/00000000-0000-0000-0000-000000000000/situacao',
      ),
    )
      .send({ ativo: false })
      .expect(404);
  });
});
