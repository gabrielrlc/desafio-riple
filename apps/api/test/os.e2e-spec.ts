import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Exige o Postgres no ar com as migrations aplicadas. Cria os próprios dados.
describe('Ordem de serviço (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const SENHA = 'senha-de-teste';
  const PREFIXO = 'E2E-OS';
  const CNPJS = ['00000000000901', '00000000000902'];
  const CPFS = [
    '00000000071',
    '00000000072',
    '00000000073',
    '00000000074',
    '00000000075',
  ];
  const token: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const http = () => request(app.getHttpServer());
  const como = (quem: string, r: request.Test) =>
    r.set('Authorization', `Bearer ${token[quem]}`);

  async function limpar() {
    const os = { numero: { startsWith: PREFIXO } };
    await prisma.apontamento.deleteMany({
      where: { itemOs: { ordemServico: os } },
    });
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
    await prisma.unidade.deleteMany({ where: { sigla: `${PREFIXO}-FILHA` } });
    await prisma.unidade.deleteMany({
      where: { sigla: { startsWith: PREFIXO } },
    });
  }

  const corpoOs = (extra: Record<string, unknown> = {}) => ({
    numero: `${PREFIXO} 0001/2026`,
    descricao: 'Sustentação',
    contratoId: ids.contrato,
    unidadeId: ids.unidadeFilha,
    inicio: '2026-12-01',
    fim: '2026-12-31',
    itens: [
      {
        itemContratoId: ids.itemPleno,
        quantidadeMinutos: 24_000,
        pessoaIds: [ids.paula],
      },
    ],
    ...extra,
  });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    prisma = app.get(PrismaService);
    await limpar();

    const mae = await prisma.unidade.create({
      data: { nome: 'Mãe', sigla: `${PREFIXO}-MAE` },
    });
    const filha = await prisma.unidade.create({
      data: { nome: 'Filha', sigla: `${PREFIXO}-FILHA`, paiId: mae.id },
    });
    const fora = await prisma.unidade.create({
      data: { nome: 'Fora', sigla: `${PREFIXO}-FORA` },
    });
    ids.unidadeFilha = filha.id;
    ids.unidadeFora = fora.id;

    const alfa = await prisma.fornecedor.create({
      data: { razaoSocial: 'Fornecedor E2E Um', cnpj: CNPJS[0] },
    });
    const beta = await prisma.fornecedor.create({
      data: { razaoSocial: 'Fornecedor E2E Dois', cnpj: CNPJS[1] },
    });
    const contrato = await prisma.contrato.create({
      data: {
        numero: `${PREFIXO}-CT`,
        objeto: 'Teste',
        fornecedorId: alfa.id,
        inicio: new Date('2026-01-01T00:00:00Z'),
        fim: new Date('2026-12-31T00:00:00Z'),
        itens: {
          create: [
            {
              descricao: 'Analista pleno',
              quantidadeMinutos: 60_000,
              valorHora: '100.00',
            },
          ],
        },
      },
      include: { itens: true },
    });
    ids.contrato = contrato.id;
    ids.itemPleno = contrato.itens[0].id;

    const senhaHash = await gerarHashSenha(SENHA);
    const pessoas = [
      { chave: 'admin', perfis: ['ADMIN'] as const, extra: {} },
      {
        chave: 'gestor',
        perfis: ['GESTOR'] as const,
        extra: { unidadeId: mae.id },
      },
      {
        chave: 'paula',
        perfis: ['ATE'] as const,
        extra: { fornecedorId: alfa.id },
      },
      {
        chave: 'outro',
        perfis: ['ATE'] as const,
        extra: { fornecedorId: beta.id },
      },
      {
        chave: 'pedro',
        perfis: ['ATE'] as const,
        extra: { fornecedorId: alfa.id },
      },
    ];
    for (const [i, p] of pessoas.entries()) {
      const criada = await prisma.pessoa.create({
        data: {
          nome: `Pessoa ${p.chave}`,
          email: `${p.chave}.os@exemplo.dev`,
          cpf: CPFS[i],
          senhaHash,
          perfis: [...p.perfis],
          ...p.extra,
        },
      });
      ids[p.chave] = criada.id;
      const res = await http()
        .post('/api/acesso/login')
        .send({ email: `${p.chave}.os@exemplo.dev`, senha: SENHA });
      token[p.chave] = res.body.token as string;
    }
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it('Profissional não abre OS: 403', async () => {
    await como('paula', http().post('/api/os')).send(corpoOs()).expect(403);
  });

  it('D14: profissional de outro fornecedor é recusado', async () => {
    const res = await como('gestor', http().post('/api/os'))
      .send(
        corpoOs({
          itens: [
            {
              itemContratoId: ids.itemPleno,
              quantidadeMinutos: 600,
              pessoaIds: [ids.outro],
            },
          ],
        }),
      )
      .expect(400);
    expect(res.body.message).toContain(
      'Só se aloca profissional do fornecedor do contrato.',
    );
  });

  it('OS-02: vigência fora do contrato é recusada', async () => {
    const res = await como('gestor', http().post('/api/os'))
      .send(corpoOs({ fim: '2027-01-15' }))
      .expect(400);
    expect(res.body.message).toContain(
      'A vigência da OS precisa estar dentro da vigência do contrato.',
    );
  });

  it('AC-05: gestor não abre OS fora da árvore da unidade dele', async () => {
    const res = await como('gestor', http().post('/api/os'))
      .send(corpoOs({ unidadeId: ids.unidadeFora }))
      .expect(403);
    expect(res.body.message).toBe(
      'Você só gerencia OS da sua unidade e das unidades abaixo dela.',
    );
  });

  it('OS-01, OS-07, OS-08: gestor abre OS na unidade filha, com valor copiado e alocação', async () => {
    const res = await como('gestor', http().post('/api/os'))
      .send(corpoOs())
      .expect(201);
    ids.os = res.body.id;
    ids.itemOs = res.body.itens[0].id;
    expect(res.body).toMatchObject({
      status: 'ATIVA',
      capacidadeMinutos: 24_000,
      consumidoMinutos: 0,
      saldoMinutos: 24_000,
      valorTotal: '40000.00',
    });
    expect(res.body.itens[0]).toMatchObject({
      valorHora: '100.00',
      descricao: 'Analista pleno',
    });
    expect(res.body.itens[0].alocados.map((a: { id: string }) => a.id)).toEqual(
      [ids.paula],
    );
  });

  it('OS-01: número repetido dá 409', async () => {
    const res = await como('admin', http().post('/api/os'))
      .send(corpoOs())
      .expect(409);
    expect(res.body.message).toBe('Já existe OS com este número.');
  });

  it('OS-07: não passa do disponível do contrato', async () => {
    const res = await como('admin', http().post('/api/os'))
      .send(
        corpoOs({
          numero: `${PREFIXO} 0002/2026`,
          itens: [{ itemContratoId: ids.itemPleno, quantidadeMinutos: 36_060 }],
        }),
      )
      .expect(400);
    expect(res.body.message).toContain(
      'O contrato não tem horas disponíveis suficientes para "Analista pleno".',
    );
    const contratos = await como('admin', http().get('/api/contratos')).expect(
      200,
    );
    const ct = contratos.body.find(
      (c: { id: string }) => c.id === ids.contrato,
    );
    expect(ct.itens[0]).toMatchObject({
      reservadoMinutos: 24_000,
      disponivelMinutos: 36_000,
    });
  });

  it('OS-08: aloca outro profissional e recusa repetido', async () => {
    const rota = `/api/os/${ids.os}/itens/${ids.itemOs}/alocacoes`;
    const ok = await como('gestor', http().post(rota))
      .send({ pessoaId: ids.pedro })
      .expect(201);
    expect(ok.body.itens[0].alocados).toHaveLength(2);
    const rep = await como('gestor', http().post(rota))
      .send({ pessoaId: ids.pedro })
      .expect(409);
    expect(rep.body.message).toBe('Profissional já alocado neste perfil.');
  });

  it('P4: não desaloca com apontamento pendente; validado ou recusado não impedem', async () => {
    const rota = `/api/os/${ids.os}/itens/${ids.itemOs}/alocacoes/${ids.paula}`;
    const apontamento = await prisma.apontamento.create({
      data: {
        pessoaId: ids.paula,
        itemOsId: ids.itemOs,
        data: new Date('2026-06-01T00:00:00Z'),
        entradaMinuto: 480,
        saidaMinuto: 1020,
        descricao: 'Atividade de teste da desalocação',
        minutosAlmoco: 60,
        minutosTrabalhados: 480,
        minutosRegulares: 480,
        minutosBanco: 0,
        minutosExtra: 0,
      },
    });
    const bloqueado = await como('gestor', http().delete(rota)).expect(400);
    expect(bloqueado.body.message).toBe(
      'Pessoa paula tem 1 apontamento(s) aguardando validação nesta OS. Valide ou recuse antes de desalocar.',
    );
    await prisma.apontamento.update({
      where: { id: apontamento.id },
      data: { status: 'REJEITADO', motivoRejeicao: 'Teste de recusa' },
    });
    const ok = await como('gestor', http().delete(rota)).expect(200);
    const alocados = ok.body.itens[0].alocados.map((a: { id: string }) => a.id);
    expect(alocados).not.toContain(ids.paula);
    expect(
      await prisma.apontamento.count({ where: { id: apontamento.id } }),
    ).toBe(1);
    await como('gestor', http().delete(rota)).expect(404);
    // Volta a alocação para os testes seguintes.
    await como(
      'gestor',
      http().post(`/api/os/${ids.os}/itens/${ids.itemOs}/alocacoes`),
    )
      .send({ pessoaId: ids.paula })
      .expect(201);
  });

  it('P4: profissional não desaloca: 403', async () => {
    await como(
      'paula',
      http().delete(
        `/api/os/${ids.os}/itens/${ids.itemOs}/alocacoes/${ids.pedro}`,
      ),
    ).expect(403);
  });

  it('D15: suspende, reativa, encerra e não volta', async () => {
    const rota = `/api/os/${ids.os}/status`;
    await como('gestor', http().patch(rota))
      .send({ status: 'SUSPENSA' })
      .expect(200);
    await como('gestor', http().patch(rota))
      .send({ status: 'ATIVA' })
      .expect(200);
    await como('gestor', http().patch(rota))
      .send({ status: 'ENCERRADA' })
      .expect(200);
    const res = await como('gestor', http().patch(rota))
      .send({ status: 'ATIVA' })
      .expect(400);
    expect(res.body.message).toContain('Mudança de status não permitida');
  });

  it('D39: OS encerrada não recebe alocação', async () => {
    const res = await como(
      'gestor',
      http().post(`/api/os/${ids.os}/itens/${ids.itemOs}/alocacoes`),
    )
      .send({ pessoaId: ids.pedro })
      .expect(400);
    expect(res.body.message).toContain('OS encerrada não recebe alocação.');
  });

  it('AC-05 e AC-06: cada um vê só o que deve', async () => {
    const doGestor = await como('gestor', http().get('/api/os')).expect(200);
    expect(doGestor.body.map((o: { id: string }) => o.id)).toContain(ids.os);
    const daPaula = await como('paula', http().get('/api/os')).expect(200);
    expect(daPaula.body.map((o: { id: string }) => o.id)).toEqual([ids.os]);
    const doOutro = await como('outro', http().get('/api/os')).expect(200);
    expect(doOutro.body).toEqual([]);
  });
});
