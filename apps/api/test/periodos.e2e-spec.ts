import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Exige o Postgres no ar com as migrations aplicadas. Usa datas de 2023, para
// não cruzar com os ciclos do seed nem com os dos outros testes.
describe('Períodos e faturamento (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const SENHA = 'senha-de-teste';
  const PREFIXO = 'E2E-PER';
  const CNPJ = '00000000000941';
  const CPFS = ['00000000041', '00000000042', '00000000043', '00000000044'];
  const DE_2023 = {
    inicio: { gte: new Date('2023-01-01T00:00:00Z') },
    fim: { lte: new Date('2023-12-31T00:00:00Z') },
  };
  const token: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const http = () => request(app.getHttpServer());
  const como = (quem: string, r: request.Test) =>
    r.set('Authorization', `Bearer ${token[quem]}`);
  const dia = (s: string) => new Date(`${s}T00:00:00Z`);

  async function apontamento(o: {
    data: string;
    status: 'ENVIADO' | 'VALIDADO';
    itemOsId?: string;
    regulares?: number;
    banco?: number;
    extra?: number;
    faturaveis?: number;
  }) {
    const regulares = o.regulares ?? 480;
    const banco = o.banco ?? 0;
    const extra = o.extra ?? 0;
    const criado = await prisma.apontamento.create({
      data: {
        pessoaId: ids.ana,
        itemOsId: o.itemOsId ?? ids.analista,
        data: dia(o.data),
        entradaMinuto: 480,
        saidaMinuto: 540 + regulares + banco + extra,
        descricao: 'Atividade de teste do fechamento',
        minutosAlmoco: 60,
        minutosTrabalhados: regulares + banco + extra,
        minutosRegulares: regulares,
        minutosBanco: banco,
        minutosExtra: extra,
        status: o.status,
        ...(o.status === 'VALIDADO'
          ? {
              percentualExtra: 150,
              minutosFaturaveis: o.faturaveis ?? regulares + banco,
            }
          : {}),
      },
    });
    return criado.id;
  }

  async function limpar() {
    const os = { numero: { startsWith: PREFIXO } };
    await prisma.apontamento.deleteMany({
      where: { itemOs: { ordemServico: os } },
    });
    await prisma.periodoFaturamento.deleteMany({
      where: { OR: [{ ordemServico: os }, { periodoMensal: DE_2023 }] },
    });
    await prisma.periodoMensal.deleteMany({ where: DE_2023 });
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
    await prisma.fornecedor.deleteMany({ where: { cnpj: CNPJ } });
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
      data: { nome: 'Unidade E2E Períodos', sigla: `${PREFIXO}-UN` },
    });
    const fora = await prisma.unidade.create({
      data: { nome: 'Outra unidade', sigla: `${PREFIXO}-FORA` },
    });
    const fornecedor = await prisma.fornecedor.create({
      data: { razaoSocial: 'Fornecedor E2E Períodos', cnpj: CNPJ },
    });
    const contrato = await prisma.contrato.create({
      data: {
        numero: `${PREFIXO}-CT`,
        objeto: 'Teste',
        fornecedorId: fornecedor.id,
        inicio: dia('2023-01-01'),
        fim: dia('2023-12-31'),
        itens: {
          create: [
            {
              descricao: 'Analista pleno',
              quantidadeMinutos: 60_000,
              valorHora: '150.00',
            },
            {
              descricao: 'Desenvolvedor sênior',
              quantidadeMinutos: 60_000,
              valorHora: '120.00',
            },
          ],
        },
      },
      include: { itens: true },
    });

    const senhaHash = await gerarHashSenha(SENHA);
    const pessoas = [
      { chave: 'ana', perfis: ['ATE'] as const },
      { chave: 'gestor', perfis: ['GESTOR'] as const, unidade: unidade.id },
      { chave: 'outro', perfis: ['GESTOR'] as const, unidade: fora.id },
      { chave: 'admin', perfis: ['ADMIN'] as const },
    ];
    for (const [i, p] of pessoas.entries()) {
      const criada = await prisma.pessoa.create({
        data: {
          nome: `Pessoa ${p.chave}`,
          email: `${p.chave}.per@exemplo.dev`,
          cpf: CPFS[i],
          senhaHash,
          perfis: [...p.perfis],
          ...(p.perfis[0] === 'ATE' ? { fornecedorId: fornecedor.id } : {}),
          ...('unidade' in p ? { unidadeId: p.unidade } : {}),
        },
      });
      ids[p.chave] = criada.id;
      const res = await http()
        .post('/api/acesso/login')
        .send({ email: `${p.chave}.per@exemplo.dev`, senha: SENHA });
      token[p.chave] = res.body.token as string;
    }

    const os = await prisma.ordemServico.create({
      data: {
        numero: `${PREFIXO} 0001/2023`,
        descricao: 'OS de teste',
        contratoId: contrato.id,
        unidadeId: unidade.id,
        inicio: dia('2023-01-01'),
        fim: dia('2023-06-30'),
        itens: {
          create: contrato.itens.map((ic) => ({
            itemContratoId: ic.id,
            quantidadeMinutos: 100 * 60,
            valorHora: ic.valorHora ?? '0',
            alocacoes: { create: [{ pessoaId: ids.ana }] },
          })),
        },
      },
      include: { itens: { include: { itemContrato: true } } },
    });
    const item = (d: string) =>
      os.itens.find((i) => i.itemContrato.descricao === d)!.id;
    ids.analista = item('Analista pleno');
    ids.dev = item('Desenvolvedor sênior');
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  const doCiclo = async (id: string) => {
    const res = await como('admin', http().get('/api/periodos')).expect(200);
    return (res.body as { id: string }[]).find((p) => p.id === id) as Record<
      string,
      unknown
    >;
  };

  it('P6: gestor e profissional não acessam os períodos', async () => {
    await como('gestor', http().get('/api/periodos')).expect(403);
    await como('ana', http().get('/api/periodos')).expect(403);
    await como('gestor', http().post('/api/periodos'))
      .send({ nome: 'X', inicio: '2023-07-01', fim: '2023-07-31' })
      .expect(403);
    await como('ana', http().get('/api/faturamento/periodos')).expect(403);
  });

  it('PER-01: o administrador cria períodos, e os inválidos são recusados', async () => {
    const jan = await como('admin', http().post('/api/periodos'))
      .send({ nome: 'Janeiro 2023', inicio: '2023-01-01', fim: '2023-01-31' })
      .expect(201);
    expect(jan.body).toMatchObject({ nome: 'Janeiro 2023', status: 'ABERTO' });
    ids.jan = jan.body.id as string;
    const fev = await como('admin', http().post('/api/periodos'))
      .send({ nome: 'Fevereiro 2023', inicio: '2023-02-01', fim: '2023-02-28' })
      .expect(201);
    ids.fev = fev.body.id as string;

    const erro = async (corpo: Record<string, string>, msg: string) => {
      const res = await como('admin', http().post('/api/periodos'))
        .send(corpo)
        .expect(400);
      expect(res.body.message).toBe(msg);
    };
    await erro(
      { nome: ' ', inicio: '2023-03-01', fim: '2023-03-31' },
      'Informe o nome do período.',
    );
    await erro(
      { nome: 'Março', inicio: '2023-03-31', fim: '2023-03-01' },
      'O fim do período precisa ser depois do início.',
    );
    await erro(
      { nome: 'Março', inicio: '2023-02-15', fim: '2023-03-15' },
      'As datas coincidem com outro período já cadastrado.',
    );
  });

  it('PER-05: com apontamento aguardando validação, o período não fecha', async () => {
    ids.v1 = await apontamento({ data: '2023-01-10', status: 'VALIDADO' });
    ids.v2 = await apontamento({
      data: '2023-01-11',
      status: 'VALIDADO',
      banco: 120,
      extra: 60,
      faturaveis: 690,
    });
    ids.pendente = await apontamento({ data: '2023-01-12', status: 'ENVIADO' });
    ids.v3 = await apontamento({
      data: '2023-02-10',
      status: 'VALIDADO',
      itemOsId: ids.dev,
    });

    expect(await doCiclo(ids.jan)).toMatchObject({
      validados: 2,
      pendentes: 1,
      minutos: 1170,
      bloqueio: '1 apontamento(s) aguardando validação',
    });
    const res = await como(
      'admin',
      http().post(`/api/periodos/${ids.jan}/fechar`),
    ).expect(400);
    expect(res.body.message).toBe('1 apontamento(s) aguardando validação');
  });

  it('D11: só fecha com os períodos anteriores fechados', async () => {
    expect((await doCiclo(ids.fev)).bloqueio).toBe(
      'Feche antes o período anterior',
    );
    const res = await como(
      'admin',
      http().post(`/api/periodos/${ids.fev}/fechar`),
    ).expect(400);
    expect(res.body.message).toBe('Feche antes o período anterior');
  });

  it('FAT-01 e FAT-02: a prévia soma só os validados, por pessoa e perfil', async () => {
    await prisma.apontamento.update({
      where: { id: ids.pendente },
      data: { status: 'REJEITADO', motivoRejeicao: 'Recusado no teste' },
    });
    const res = await como(
      'gestor',
      http().get(`/api/faturamento/${ids.jan}`),
    ).expect(200);
    expect(res.body.periodo).toMatchObject({ status: 'ABERTO' });
    expect(res.body.linhas).toHaveLength(1);
    expect(res.body.linhas[0]).toMatchObject({
      pessoa: { nome: 'Pessoa ana' },
      perfil: 'Analista pleno',
      os: { numero: `${PREFIXO} 0001/2023` },
      minutosRegulares: 960,
      minutosBanco: 120,
      minutosExtra: 60,
      minutosFaturaveis: 1170,
      valorHora: '150.00',
      valor: '2925.00',
    });
    expect(res.body).toMatchObject({
      minutos: 1170,
      profissionais: 1,
      valor: '2925.00',
    });
  });

  it('PER-08 e FAT-04: fechar congela, com os mesmos números da prévia', async () => {
    const res = await como(
      'admin',
      http().post(`/api/periodos/${ids.jan}/fechar`),
    ).expect(200);
    expect(res.body).toMatchObject({
      status: 'FECHADO',
      minutos: 1170,
      bloqueio: null,
    });

    const periodo = await prisma.periodoFaturamento.findFirstOrThrow({
      where: { periodoMensalId: ids.jan },
      include: { linhas: true, apontamentos: { select: { id: true } } },
    });
    expect(periodo).toMatchObject({ status: 'FECHADO', minutosTotal: 1170 });
    expect(periodo.valorTotal?.toString()).toBe('2925');
    expect(periodo.linhas).toHaveLength(1);
    expect(periodo.apontamentos.map((a) => a.id).sort()).toEqual(
      [ids.v1, ids.v2].sort(),
    );

    const fat = await como(
      'admin',
      http().get(`/api/faturamento/${ids.jan}`),
    ).expect(200);
    expect(fat.body).toMatchObject({
      periodo: { status: 'FECHADO' },
      minutos: 1170,
      valor: '2925.00',
    });
    expect(fat.body.linhas[0]).toMatchObject({
      valorHora: '150.00',
      valor: '2925.00',
    });
  });

  it('PER-08: com o período fechado, nada muda nas datas dele', async () => {
    const desfazer = await como(
      'gestor',
      http().post(`/api/validacao/${ids.v1}/desfazer`),
    ).expect(400);
    expect(desfazer.body.message).toBe(
      'Esta data pertence a um período já fechado.',
    );
    const registro = await como('ana', http().post('/api/apontamentos'))
      .send({
        itemOsId: ids.analista,
        data: '2023-01-20',
        entrada: '08:00',
        saida: '12:00',
        descricao: 'Tentativa em período fechado',
      })
      .expect(400);
    expect(registro.body.message).toBe(
      'Esta data pertence a um período já fechado.',
    );
    const denovo = await como(
      'admin',
      http().post(`/api/periodos/${ids.jan}/fechar`),
    ).expect(400);
    expect(denovo.body.message).toBe('O período já está fechado.');
  });

  it('APR-02: o gestor de outra unidade não vê as linhas', async () => {
    const res = await como(
      'outro',
      http().get(`/api/faturamento/${ids.jan}`),
    ).expect(200);
    expect(res.body).toMatchObject({ linhas: [], valor: '0.00', minutos: 0 });
  });

  it('D11: fechado o anterior, o seguinte pode fechar', async () => {
    expect((await doCiclo(ids.fev)).bloqueio).toBeNull();
  });

  it('PER-12: reabrir desfaz o fechamento', async () => {
    const res = await como(
      'admin',
      http().post(`/api/periodos/${ids.jan}/reabrir`),
    ).expect(200);
    expect(res.body).toMatchObject({ status: 'ABERTO', minutos: 1170 });
    expect(
      await prisma.linhaFaturamento.count({
        where: { periodoFaturamento: { periodoMensalId: ids.jan } },
      }),
    ).toBe(0);
    expect(
      await prisma.apontamento.count({
        where: { id: { in: [ids.v1, ids.v2] }, periodoFaturamentoId: null },
      }),
    ).toBe(2);
    await como(
      'gestor',
      http().post(`/api/validacao/${ids.v1}/desfazer`),
    ).expect(200);
    const denovo = await como(
      'admin',
      http().post(`/api/periodos/${ids.jan}/reabrir`),
    ).expect(400);
    expect(denovo.body.message).toBe('O período já está aberto.');
  });
});
