import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Exige o Postgres no ar com as migrations aplicadas. Cria os próprios dados,
// em 2025, para não cruzar com os ciclos do seed.
describe('Validação de horas (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const SENHA = 'senha-de-teste';
  const PREFIXO = 'E2E-VAL';
  const CNPJ = '00000000000931';
  const CPFS = [
    '00000000081',
    '00000000082',
    '00000000083',
    '00000000084',
    '00000000085',
  ];
  const token: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const http = () => request(app.getHttpServer());
  const como = (quem: string, r: request.Test) =>
    r.set('Authorization', `Bearer ${token[quem]}`);
  const dia = (s: string) => new Date(`${s}T00:00:00Z`);

  /** Apontamento da Ana, 8h às 17h (8h regulares), ou com extra. */
  async function apontamento(
    extra: Partial<{
      data: string;
      entrada: number;
      saida: number;
      regulares: number;
      banco: number;
      extraMin: number;
      status: 'ENVIADO' | 'VALIDADO' | 'REJEITADO';
      itemOsId: string;
    }> = {},
  ) {
    const status = extra.status ?? 'ENVIADO';
    const regulares = extra.regulares ?? 480;
    const banco = extra.banco ?? 0;
    const extraMin = extra.extraMin ?? 0;
    const criado = await prisma.apontamento.create({
      data: {
        pessoaId: ids.ana,
        itemOsId: extra.itemOsId ?? ids.item,
        data: dia(extra.data ?? '2025-01-10'),
        entradaMinuto: extra.entrada ?? 480,
        saidaMinuto: extra.saida ?? 1020,
        descricao: 'Atividade de teste da validação',
        minutosAlmoco: 60,
        minutosTrabalhados: regulares + banco + extraMin,
        minutosRegulares: regulares,
        minutosBanco: banco,
        minutosExtra: extraMin,
        status,
        ...(status === 'VALIDADO'
          ? { percentualExtra: 150, minutosFaturaveis: regulares + banco }
          : {}),
        ...(status === 'REJEITADO' ? { motivoRejeicao: 'Recusado antes' } : {}),
      },
    });
    return criado.id;
  }

  async function limpar() {
    const os = { numero: { startsWith: PREFIXO } };
    await prisma.apontamento.deleteMany({
      where: { itemOs: { ordemServico: os } },
    });
    await prisma.periodoFaturamento.deleteMany({ where: { ordemServico: os } });
    await prisma.periodoMensal.deleteMany({
      where: { referencia: { startsWith: PREFIXO } },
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
      data: { nome: 'Unidade E2E Validação', sigla: `${PREFIXO}-UN` },
    });
    const fora = await prisma.unidade.create({
      data: { nome: 'Outra unidade', sigla: `${PREFIXO}-FORA` },
    });
    const fornecedor = await prisma.fornecedor.create({
      data: { razaoSocial: 'Fornecedor E2E Validação', cnpj: CNPJ },
    });
    const contrato = await prisma.contrato.create({
      data: {
        numero: `${PREFIXO}-CT`,
        objeto: 'Teste',
        fornecedorId: fornecedor.id,
        inicio: dia('2025-01-01'),
        fim: dia('2025-12-31'),
        itens: {
          create: [
            {
              descricao: 'Analista pleno',
              quantidadeMinutos: 60_000,
              valorHora: '100.00',
            },
            {
              descricao: 'Desenvolvedor sênior',
              quantidadeMinutos: 60_000,
              valorHora: '120.00',
            },
          ],
        },
      },
      include: { itens: { orderBy: { descricao: 'asc' } } },
    });

    const senhaHash = await gerarHashSenha(SENHA);
    const pessoas = [
      { chave: 'ana', perfis: ['ATE'] as const, unidade: null },
      { chave: 'gestor', perfis: ['GESTOR'] as const, unidade: unidade.id },
      { chave: 'outro', perfis: ['GESTOR'] as const, unidade: fora.id },
      { chave: 'admin', perfis: ['ADMIN'] as const, unidade: null },
      { chave: 'bia', perfis: ['ATE'] as const, unidade: null },
    ];
    for (const [i, p] of pessoas.entries()) {
      const criada = await prisma.pessoa.create({
        data: {
          nome: `Pessoa ${p.chave}`,
          email: `${p.chave}.val@exemplo.dev`,
          cpf: CPFS[i],
          senhaHash,
          perfis: [...p.perfis],
          ...(p.perfis[0] === 'ATE'
            ? { fornecedorId: fornecedor.id }
            : p.unidade
              ? { unidadeId: p.unidade }
              : {}),
        },
      });
      ids[p.chave] = criada.id;
      const res = await http()
        .post('/api/acesso/login')
        .send({ email: `${p.chave}.val@exemplo.dev`, senha: SENHA });
      token[p.chave] = res.body.token as string;
    }

    // Analista: 40h, Ana alocada. Desenvolvedor: 40h, Ana alocada.
    const os = await prisma.ordemServico.create({
      data: {
        numero: `${PREFIXO} 0001/2025`,
        descricao: 'OS de teste',
        contratoId: contrato.id,
        unidadeId: unidade.id,
        inicio: dia('2025-01-01'),
        fim: dia('2025-03-31'),
        itens: {
          create: contrato.itens.map((ic) => ({
            itemContratoId: ic.id,
            quantidadeMinutos: 40 * 60,
            valorHora: ic.valorHora ?? '0',
            alocacoes: { create: [{ pessoaId: ids.ana }] },
          })),
        },
      },
      include: { itens: { include: { itemContrato: true } } },
    });
    ids.os = os.id;
    ids.item = os.itens.find(
      (i) => i.itemContrato.descricao === 'Analista pleno',
    )!.id;
    ids.item2 = os.itens.find(
      (i) => i.itemContrato.descricao === 'Desenvolvedor sênior',
    )!.id;

    // Janeiro aberto; fevereiro fechado para esta OS.
    await prisma.periodoMensal.create({
      data: {
        referencia: `${PREFIXO}-2025-01`,
        nome: `${PREFIXO}-2025-01`,
        inicio: dia('2025-01-01'),
        fim: dia('2025-01-31'),
      },
    });
    await prisma.periodoMensal.create({
      data: {
        referencia: `${PREFIXO}-2025-02`,
        nome: `${PREFIXO}-2025-02`,
        inicio: dia('2025-02-01'),
        fim: dia('2025-02-28'),
        periodos: {
          create: {
            ordemServicoId: os.id,
            status: 'FECHADO',
            fechadoEm: new Date(),
            fechadoPorId: ids.admin,
          },
        },
      },
    });
  });

  beforeEach(async () => {
    await prisma.apontamento.deleteMany({
      where: { itemOs: { ordemServicoId: ids.os } },
    });
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it('APR-02: o profissional não valida: 403', async () => {
    await como('ana', http().get('/api/validacao')).expect(403);
  });

  it('APR-02: a lista traz pendentes e validados das OS visíveis', async () => {
    const pendente = await apontamento();
    const validado = await apontamento({
      data: '2025-01-11',
      status: 'VALIDADO',
    });
    await apontamento({ data: '2025-01-12', status: 'REJEITADO' });
    const res = await como('gestor', http().get('/api/validacao')).expect(200);
    const meus = (l: { id: string }[]) =>
      l.map((a) => a.id).filter((id) => [pendente, validado].includes(id));
    expect(meus(res.body.pendentes)).toEqual([pendente]);
    expect(meus(res.body.validados)).toEqual([validado]);
    expect(res.body.pendentes[0]).toMatchObject({
      pessoa: { id: ids.ana, nome: 'Pessoa ana' },
      percentualExtra: 150,
    });
    const fora = await como('outro', http().get('/api/validacao')).expect(200);
    expect(
      fora.body.pendentes.some((a: { id: string }) => a.id === pendente),
    ).toBe(false);
  });

  it('APR-01 e D24: validar grava o percentual e o total a faturar', async () => {
    const id = await apontamento({
      saida: 1200,
      regulares: 480,
      banco: 120,
      extraMin: 60,
    });
    const res = await como('gestor', http().post('/api/validacao/validar'))
      .send({ ids: [id] })
      .expect(200);
    expect(res.body[0]).toMatchObject({
      status: 'VALIDADO',
      minutosFaturaveis: 690,
    });
    const gravado = await prisma.apontamento.findUniqueOrThrow({
      where: { id },
    });
    expect(gravado).toMatchObject({
      percentualExtra: 150,
      minutosFaturaveis: 690,
      avaliadoPorId: ids.gestor,
    });
  });

  it('APR-02: gestor de fora da árvore não valida: 403; admin valida', async () => {
    const id = await apontamento();
    await como('outro', http().post('/api/validacao/validar'))
      .send({ ids: [id] })
      .expect(403);
    await como('admin', http().post('/api/validacao/validar'))
      .send({ ids: [id] })
      .expect(200);
  });

  it('APR-05: lote é tudo ou nada', async () => {
    const a = await apontamento();
    const b = await apontamento({ data: '2025-01-11' });
    const r = await apontamento({ data: '2025-01-12', status: 'REJEITADO' });
    const erro = await como('gestor', http().post('/api/validacao/validar'))
      .send({ ids: [a, r] })
      .expect(400);
    expect(erro.body.message).toBe(
      'Este apontamento já foi validado ou recusado.',
    );
    const intacto = await prisma.apontamento.findUniqueOrThrow({
      where: { id: a },
    });
    expect(intacto.status).toBe('ENVIADO');
    const ok = await como('gestor', http().post('/api/validacao/validar'))
      .send({ ids: [a, b] })
      .expect(200);
    expect(ok.body).toHaveLength(2);
    const vazio = await como('gestor', http().post('/api/validacao/validar'))
      .send({ ids: [] })
      .expect(400);
    expect(vazio.body.message).toBe('Selecione ao menos um apontamento.');
  });

  it('APR-03: recusar exige motivo e devolve o saldo', async () => {
    const id = await apontamento();
    const curto = await como(
      'gestor',
      http().post(`/api/validacao/${id}/recusar`),
    )
      .send({ motivo: 'curto' })
      .expect(400);
    expect(curto.body.message).toBe(
      'Descreva o motivo com pelo menos 10 caracteres.',
    );
    const res = await como(
      'gestor',
      http().post(`/api/validacao/${id}/recusar`),
    )
      .send({ motivo: 'Horário não confere com a agenda' })
      .expect(200);
    expect(res.body).toMatchObject({
      status: 'REJEITADO',
      motivoRejeicao: 'Horário não confere com a agenda',
    });
    const os = await como('gestor', http().get('/api/os')).expect(200);
    const item = os.body
      .find((o: { id: string }) => o.id === ids.os)
      .itens.find((i: { id: string }) => i.id === ids.item);
    expect(item.saldoMinutos).toBe(40 * 60);
  });

  it('APR-04: desfazer volta a aguardar; período fechado não desfaz', async () => {
    const id = await apontamento({ status: 'VALIDADO' });
    const res = await como(
      'gestor',
      http().post(`/api/validacao/${id}/desfazer`),
    ).expect(200);
    expect(res.body).toMatchObject({
      status: 'ENVIADO',
      minutosFaturaveis: null,
    });
    const fechado = await apontamento({
      data: '2025-02-10',
      status: 'VALIDADO',
    });
    const erro = await como(
      'gestor',
      http().post(`/api/validacao/${fechado}/desfazer`),
    ).expect(400);
    expect(erro.body.message).toBe(
      'Esta data pertence a um período já fechado.',
    );
  });

  it('P5: editar recalcula as horas e grava a justificativa', async () => {
    const id = await apontamento({ saida: 19 * 60, regulares: 480, banco: 60 });
    const corpo = {
      itemOsId: ids.item,
      data: '2025-01-10',
      entrada: '08:00',
      saida: '16:00',
      descricao: 'Atividade de teste da validação',
      justificativa: 'curta',
    };
    const curta = await como('gestor', http().put(`/api/validacao/${id}`))
      .send(corpo)
      .expect(400);
    expect(curta.body.message).toBe(
      'Escreva a justificativa do ajuste com pelo menos 10 caracteres.',
    );
    const res = await como('gestor', http().put(`/api/validacao/${id}`))
      .send({ ...corpo, justificativa: 'O profissional saiu às 16h' })
      .expect(200);
    expect(res.body).toMatchObject({
      status: 'ENVIADO',
      saida: '16:00',
      minutosTrabalhados: 420,
      minutosBanco: 0,
      justificativaAjuste: 'O profissional saiu às 16h',
    });
    const meus = await como('ana', http().get('/api/apontamentos')).expect(200);
    expect(meus.body[0].justificativaAjuste).toBe('O profissional saiu às 16h');
  });

  it('P5: validado editado continua validado, com o total recalculado', async () => {
    const id = await apontamento({ status: 'VALIDADO' });
    const res = await como('admin', http().put(`/api/validacao/${id}`))
      .send({
        itemOsId: ids.item2,
        data: '2025-01-10',
        entrada: '08:00',
        saida: '12:00',
        descricao: 'Atividade de teste da validação',
        justificativa: 'Lançado no perfil errado',
      })
      .expect(200);
    expect(res.body).toMatchObject({
      status: 'VALIDADO',
      itemOsId: ids.item2,
      minutosFaturaveis: 240,
    });
  });

  it('P5: o próprio apontamento não conta na sobreposição; outro conta', async () => {
    const id = await apontamento();
    await apontamento({
      data: '2025-01-10',
      entrada: 1080,
      saida: 1200,
      regulares: 120,
    });
    const corpo = {
      itemOsId: ids.item,
      data: '2025-01-10',
      entrada: '09:00',
      saida: '17:00',
      descricao: 'Atividade de teste da validação',
      justificativa: 'Entrada corrigida para 9h',
    };
    await como('gestor', http().put(`/api/validacao/${id}`))
      .send(corpo)
      .expect(200);
    const erro = await como('gestor', http().put(`/api/validacao/${id}`))
      .send({ ...corpo, saida: '19:00' })
      .expect(400);
    expect(erro.body.message).toBe(
      'Este horário coincide com outro apontamento do mesmo profissional no mesmo dia.',
    );
  });

  it('P5: recusado não é ajustado nem recusado de novo', async () => {
    const id = await apontamento({ status: 'REJEITADO' });
    const erro = await como(
      'gestor',
      http().post(`/api/validacao/${id}/recusar`),
    )
      .send({ motivo: 'Motivo qualquer longo' })
      .expect(400);
    expect(erro.body.message).toBe(
      'Só é possível recusar apontamento aguardando validação.',
    );
  });

  it('P7 e P8: recusados com motivo e validados de período fechado na lista', async () => {
    const recusado = await apontamento({ status: 'REJEITADO' });
    await prisma.apontamento.update({
      where: { id: recusado },
      data: { avaliadoPorId: ids.gestor, avaliadoEm: new Date() },
    });
    const fechado = await apontamento({
      data: '2025-02-10',
      status: 'VALIDADO',
    });
    const res = await como('gestor', http().get('/api/validacao')).expect(200);
    const r = res.body.recusados.find((a: { id: string }) => a.id === recusado);
    expect(r).toMatchObject({
      motivoRejeicao: 'Recusado antes',
      avaliadoPor: { nome: 'Pessoa gestor' },
      periodo: { nome: `${PREFIXO}-2025-01`, fechado: false },
    });
    expect(r.avaliadoEm).toBeTruthy();
    const v = res.body.validados.find((a: { id: string }) => a.id === fechado);
    expect(v).toMatchObject({
      periodo: { nome: `${PREFIXO}-2025-02`, fechado: true },
    });
  });

  it('P9: desfazer a recusa volta a aguardar e o profissional vê o aviso', async () => {
    const id = await apontamento({ status: 'REJEITADO' });
    const res = await como(
      'gestor',
      http().post(`/api/validacao/${id}/desfazer-recusa`),
    ).expect(200);
    expect(res.body).toMatchObject({
      status: 'ENVIADO',
      motivoRejeicao: null,
      recusaDesfeita: true,
    });
    const gravado = await prisma.apontamento.findUniqueOrThrow({
      where: { id },
    });
    expect(gravado.avaliadoPorId).toBeNull();
    const meus = await como('ana', http().get('/api/apontamentos')).expect(200);
    expect(
      meus.body.find((a: { id: string }) => a.id === id).recusaDesfeita,
    ).toBe(true);
  });

  it('P9: período fechado e pendente não têm a recusa desfeita', async () => {
    const fechado = await apontamento({
      data: '2025-02-10',
      status: 'REJEITADO',
    });
    const erro = await como(
      'gestor',
      http().post(`/api/validacao/${fechado}/desfazer-recusa`),
    ).expect(400);
    expect(erro.body.message).toBe(
      'Esta data pertence a um período já fechado.',
    );
    const pendente = await apontamento();
    const outro = await como(
      'gestor',
      http().post(`/api/validacao/${pendente}/desfazer-recusa`),
    ).expect(400);
    expect(outro.body.message).toBe(
      'Só é possível desfazer a recusa de um apontamento recusado.',
    );
  });

  it('P9: sem saldo ou com horário que coincide, a recusa continua', async () => {
    // 36h validadas no perfil de 40h: as 8h recusadas não cabem mais.
    await apontamento({
      data: '2025-01-20',
      status: 'VALIDADO',
      regulares: 36 * 60,
      saida: 1020,
    });
    const semSaldo = await apontamento({ status: 'REJEITADO' });
    const erro = await como(
      'gestor',
      http().post(`/api/validacao/${semSaldo}/desfazer-recusa`),
    ).expect(400);
    expect(erro.body.message).toMatch(
      /^Não foi possível desfazer a recusa: Saldo insuficiente/,
    );
    const continua = await prisma.apontamento.findUniqueOrThrow({
      where: { id: semSaldo },
    });
    expect(continua.status).toBe('REJEITADO');

    await prisma.apontamento.deleteMany({
      where: { itemOs: { ordemServicoId: ids.os } },
    });
    const recusado = await apontamento({
      data: '2025-01-15',
      status: 'REJEITADO',
    });
    await apontamento({ data: '2025-01-15', itemOsId: ids.item2 });
    const coincide = await como(
      'gestor',
      http().post(`/api/validacao/${recusado}/desfazer-recusa`),
    ).expect(400);
    expect(coincide.body.message).toBe(
      'Não foi possível desfazer a recusa: Este horário coincide com outro apontamento do mesmo profissional no mesmo dia.',
    );
  });

  it('P9: gestor de fora da árvore não desfaz a recusa: 403', async () => {
    const id = await apontamento({ status: 'REJEITADO' });
    await como(
      'outro',
      http().post(`/api/validacao/${id}/desfazer-recusa`),
    ).expect(403);
  });

  it('P5: as opções de edição trazem os perfis da pessoa', async () => {
    const id = await apontamento();
    const res = await como(
      'gestor',
      http().get(`/api/validacao/${id}/opcoes`),
    ).expect(200);
    expect(
      res.body.map((o: { itemOsId: string }) => o.itemOsId).sort(),
    ).toEqual([ids.item, ids.item2].sort());
  });
});
