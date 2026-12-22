import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Exige o Postgres no ar com as migrations aplicadas. Cria os próprios dados,
// em 2025, para não cruzar com os ciclos do seed.
describe('Apontamento (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const SENHA = 'senha-de-teste';
  const PREFIXO = 'E2E-AP';
  const CNPJ = '00000000000911';
  const CPFS = ['00000000061', '00000000062', '00000000063'];
  const token: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const http = () => request(app.getHttpServer());
  const como = (quem: string, r: request.Test) =>
    r.set('Authorization', `Bearer ${token[quem]}`);
  const dia = (s: string) => new Date(`${s}T00:00:00Z`);

  const corpo = (extra: Record<string, unknown> = {}) => ({
    itemOsId: ids.item,
    data: '2025-01-10',
    entrada: '08:00',
    saida: '17:00',
    descricao: 'Desenvolvimento da tela de cadastro',
    ...extra,
  });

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
      data: { nome: 'Unidade E2E', sigla: `${PREFIXO}-UN` },
    });
    const fornecedor = await prisma.fornecedor.create({
      data: { razaoSocial: 'Fornecedor E2E Apontamento', cnpj: CNPJ },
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
          ],
        },
      },
      include: { itens: true },
    });

    const senhaHash = await gerarHashSenha(SENHA);
    const pessoas = [
      { chave: 'ana', perfis: ['ATE'] as const },
      { chave: 'bia', perfis: ['ATE'] as const },
      { chave: 'gestor', perfis: ['GESTOR'] as const },
    ];
    for (const [i, p] of pessoas.entries()) {
      const criada = await prisma.pessoa.create({
        data: {
          nome: `Pessoa ${p.chave}`,
          email: `${p.chave}.ap@exemplo.dev`,
          cpf: CPFS[i],
          senhaHash,
          perfis: [...p.perfis],
          ...(p.perfis[0] === 'ATE'
            ? { fornecedorId: fornecedor.id }
            : { unidadeId: unidade.id }),
        },
      });
      ids[p.chave] = criada.id;
      const res = await http()
        .post('/api/acesso/login')
        .send({ email: `${p.chave}.ap@exemplo.dev`, senha: SENHA });
      token[p.chave] = res.body.token as string;
    }

    // 20h no perfil; Ana alocada, Bia não.
    const os = await prisma.ordemServico.create({
      data: {
        numero: `${PREFIXO} 0001/2025`,
        descricao: 'OS de teste',
        contratoId: contrato.id,
        unidadeId: unidade.id,
        inicio: dia('2025-01-01'),
        fim: dia('2025-03-31'),
        itens: {
          create: [
            {
              itemContratoId: contrato.itens[0].id,
              quantidadeMinutos: 20 * 60,
              valorHora: '100.00',
              alocacoes: { create: [{ pessoaId: ids.ana }] },
            },
          ],
        },
      },
      include: { itens: true },
    });
    ids.os = os.id;
    ids.item = os.itens[0].id;

    // Janeiro aberto; fevereiro fechado para esta OS; março sem ciclo.
    await prisma.periodoMensal.create({
      data: {
        referencia: `${PREFIXO}-2025-01`,
        inicio: dia('2025-01-01'),
        fim: dia('2025-01-31'),
      },
    });
    await prisma.periodoMensal.create({
      data: {
        referencia: `${PREFIXO}-2025-02`,
        inicio: dia('2025-02-01'),
        fim: dia('2025-02-28'),
        periodos: {
          create: {
            ordemServicoId: os.id,
            status: 'FECHADO',
            fechadoEm: new Date(),
            fechadoPorId: ids.gestor,
          },
        },
      },
    });
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it('Gestor não registra horas: 403', async () => {
    await como('gestor', http().post('/api/apontamentos'))
      .send(corpo())
      .expect(403);
  });

  it('AP-04: quem não está alocado no perfil é recusado', async () => {
    const res = await como('bia', http().post('/api/apontamentos'))
      .send(corpo())
      .expect(400);
    expect(res.body.message).toBe('Você não está alocado neste perfil da OS.');
  });

  it('OS-08: as opções mostram o perfil alocado com saldo e percentual', async () => {
    const res = await como(
      'ana',
      http().get('/api/apontamentos/opcoes'),
    ).expect(200);
    expect(res.body).toEqual([
      expect.objectContaining({
        itemOsId: ids.item,
        perfil: 'Analista pleno',
        saldoMinutos: 1200,
        percentualExtra: 150,
      }),
    ]);
    const bia = await como(
      'bia',
      http().get('/api/apontamentos/opcoes'),
    ).expect(200);
    expect(bia.body).toEqual([]);
  });

  it('AP-08, AP-09 e D24: grava as horas reais e a divisão, sem multiplicar', async () => {
    const res = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ entrada: '07:00', saida: '20:00' }))
      .expect(201);
    expect(res.body).toMatchObject({
      data: '2025-01-10',
      entrada: '07:00',
      saida: '20:00',
      status: 'ENVIADO',
      minutosAlmoco: 60,
      minutosTrabalhados: 720,
      minutosRegulares: 480,
      minutosBanco: 120,
      minutosExtra: 120,
      minutosFaturaveis: null,
    });
    ids.ap1 = res.body.id as string;

    // SAL-01: a previsão (8h + 2h + 2h x 150% = 13h) sai do saldo de 20h.
    const op = await como('ana', http().get('/api/apontamentos/opcoes'));
    expect(op.body[0].saldoMinutos).toBe(7 * 60);
  });

  it('D9: horário que cruza outro do mesmo dia é recusado', async () => {
    const res = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ entrada: '19:00', saida: '21:00' }))
      .expect(400);
    expect(res.body.message).toBe(
      'Este horário coincide com outro apontamento seu no mesmo dia.',
    );
  });

  it('D9: passar de 12h no dia é recusado', async () => {
    const res = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ entrada: '20:00', saida: '21:00' }))
      .expect(400);
    expect(res.body.message).toBe(
      'O total do dia ultrapassa o limite de 12 horas trabalhadas.',
    );
  });

  it('D18: previsão maior que o saldo é recusada', async () => {
    const res = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ data: '2025-01-11', entrada: '08:00', saida: '17:00' }))
      .expect(400);
    expect(res.body.message).toBe(
      'Saldo insuficiente na ordem de serviço: este registro pode consumir 8h e o saldo disponível é 7h. Procure a gestão da OS.',
    );
  });

  it('AP-05: período fechado e data sem ciclo são recusados', async () => {
    const fechado = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ data: '2025-02-10', saida: '12:00' }))
      .expect(400);
    expect(fechado.body.message).toBe(
      'Esta data pertence a um período já fechado.',
    );
    const semCiclo = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ data: '2025-03-10', saida: '12:00' }))
      .expect(400);
    expect(semCiclo.body.message).toBe(
      'Não há período de faturamento para esta data.',
    );
  });

  it('AP-03 e AP-04: data futura e fora da vigência são recusadas', async () => {
    const futura = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ data: '2099-01-10', saida: '12:00' }))
      .expect(400);
    expect(futura.body.message).toBe(
      'Não é possível registrar horas em data futura.',
    );
    const fora = await como('ana', http().post('/api/apontamentos'))
      .send(corpo({ data: '2024-12-31', saida: '12:00' }))
      .expect(400);
    expect(fora.body.message).toBe(
      'A data está fora da vigência da ordem de serviço.',
    );
  });

  it('D10: enviado não pode ser corrigido', async () => {
    const res = await como('ana', http().put(`/api/apontamentos/${ids.ap1}`))
      .send(corpo({ saida: '12:00' }))
      .expect(400);
    expect(res.body.message).toBe(
      'Só o apontamento devolvido pela gestão pode ser corrigido.',
    );
  });

  it('D10: devolvido é corrigido, volta para enviado e perde o motivo', async () => {
    await prisma.apontamento.update({
      where: { id: ids.ap1 },
      data: {
        status: 'REJEITADO',
        motivoRejeicao: 'Horário de saída errado',
        avaliadoPorId: ids.gestor,
        avaliadoEm: new Date(),
      },
    });
    // Devolvido não consome: o saldo volta a 20h.
    const op = await como('ana', http().get('/api/apontamentos/opcoes'));
    expect(op.body[0].saldoMinutos).toBe(20 * 60);

    const res = await como('ana', http().put(`/api/apontamentos/${ids.ap1}`))
      .send(corpo({ entrada: '08:00', saida: '17:00' }))
      .expect(200);
    expect(res.body).toMatchObject({
      id: ids.ap1,
      status: 'ENVIADO',
      motivoRejeicao: null,
      minutosTrabalhados: 480,
      minutosExtra: 0,
    });
  });

  it('D10: apontamento de outra pessoa não é encontrado', async () => {
    await como('bia', http().put(`/api/apontamentos/${ids.ap1}`))
      .send(corpo())
      .expect(404);
  });

  it('A lista traz só os apontamentos da própria pessoa', async () => {
    const ana = await como('ana', http().get('/api/apontamentos')).expect(200);
    expect(ana.body).toHaveLength(1);
    expect(ana.body[0]).toMatchObject({
      id: ids.ap1,
      os: { numero: `${PREFIXO} 0001/2025` },
      perfil: 'Analista pleno',
    });
    const bia = await como('bia', http().get('/api/apontamentos')).expect(200);
    expect(bia.body).toEqual([]);
  });
});
