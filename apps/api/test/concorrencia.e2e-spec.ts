import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Issues #26, #27 e #28: pedidos que chegam ao mesmo tempo. Usa 2021 para não
// cruzar com os ciclos das outras suítes nem com os do seed.
describe('Pedidos simultâneos (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const SENHA = 'senha-de-teste';
  const PREFIXO = 'E2E-CONC';
  const CNPJ = '00000000000961';
  const CPFS = ['00000000031', '00000000032', '00000000033'];
  const token: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const http = () => request(app.getHttpServer());
  const como = (quem: string, r: request.Test) =>
    r.set('Authorization', `Bearer ${token[quem]}`);
  const dia = (s: string) => new Date(`${s}T00:00:00Z`);
  const juntos = <T>(n: number, f: () => PromiseLike<T>) =>
    Promise.all(Array.from({ length: n }, f));
  const status = (rs: { status: number }[]) => rs.map((r) => r.status).sort((a, b) => a - b);

  let n = 0;
  async function apontamento(
    situacao: 'ENVIADO' | 'VALIDADO' | 'REJEITADO',
    minutos = 480,
    itemOsId = ids.item,
  ) {
    n += 1;
    const criado = await prisma.apontamento.create({
      data: {
        pessoaId: ids.ana,
        itemOsId,
        data: dia(`2021-03-${String(n).padStart(2, '0')}`),
        entradaMinuto: 480,
        saidaMinuto: 480 + minutos,
        descricao: 'Atividade de teste de concorrência',
        minutosAlmoco: 0,
        minutosTrabalhados: minutos,
        minutosRegulares: minutos,
        minutosBanco: 0,
        minutosExtra: 0,
        status: situacao,
        ...(situacao === 'VALIDADO'
          ? { percentualExtra: 150, minutosFaturaveis: minutos }
          : {}),
        ...(situacao === 'REJEITADO'
          ? { motivoRejeicao: 'Recusado antes' }
          : {}),
      },
    });
    return criado.id;
  }
  const situacaoDe = async (id: string) =>
    (await prisma.apontamento.findUniqueOrThrow({ where: { id } })).status;

  async function limpar() {
    const os = { numero: { startsWith: PREFIXO } };
    await prisma.apontamento.deleteMany({
      where: { itemOs: { ordemServico: os } },
    });
    await prisma.linhaFaturamento.deleteMany({
      where: { periodoFaturamento: { ordemServico: os } },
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
      data: { nome: 'Unidade E2E Concorrência', sigla: `${PREFIXO}-UN` },
    });
    const fornecedor = await prisma.fornecedor.create({
      data: { razaoSocial: 'Fornecedor E2E Concorrência', cnpj: CNPJ },
    });
    const contrato = await prisma.contrato.create({
      data: {
        numero: `${PREFIXO}-CT`,
        objeto: 'Teste',
        fornecedorId: fornecedor.id,
        inicio: dia('2021-01-01'),
        fim: dia('2021-12-31'),
        itens: {
          create: [
            {
              descricao: 'Analista',
              quantidadeMinutos: 60_000,
              valorHora: '100.00',
            },
            {
              descricao: 'Apertado',
              quantidadeMinutos: 60_000,
              valorHora: '100.00',
            },
          ],
        },
      },
      include: { itens: { orderBy: { descricao: 'asc' } } },
    });
    const senhaHash = await gerarHashSenha(SENHA);
    const pessoas = [
      { chave: 'ana', perfis: ['ATE'] as const },
      { chave: 'gestor', perfis: ['GESTOR'] as const },
      { chave: 'admin', perfis: ['ADMIN'] as const },
    ];
    for (const [i, p] of pessoas.entries()) {
      const criada = await prisma.pessoa.create({
        data: {
          nome: `Pessoa ${p.chave}`,
          email: `${p.chave}.conc@exemplo.dev`,
          cpf: CPFS[i],
          senhaHash,
          perfis: [...p.perfis],
          ...(p.chave === 'ana' ? { fornecedorId: fornecedor.id } : {}),
          ...(p.chave === 'gestor' ? { unidadeId: unidade.id } : {}),
        },
      });
      ids[p.chave] = criada.id;
      const res = await http()
        .post('/api/acesso/login')
        .send({ email: `${p.chave}.conc@exemplo.dev`, senha: SENHA });
      token[p.chave] = res.body.token as string;
    }
    // Analista com folga; "Apertado" com 8h, para o teste de saldo.
    const os = await prisma.ordemServico.create({
      data: {
        numero: `${PREFIXO} 0001/2021`,
        descricao: 'OS de teste',
        contratoId: contrato.id,
        unidadeId: unidade.id,
        inicio: dia('2021-01-01'),
        fim: dia('2021-12-31'),
        itens: {
          create: contrato.itens.map((ic) => ({
            itemContratoId: ic.id,
            quantidadeMinutos: ic.descricao === 'Apertado' ? 480 : 60_000,
            valorHora: '100.00',
            alocacoes: { create: [{ pessoaId: ids.ana }] },
          })),
        },
      },
      include: { itens: { include: { itemContrato: true } } },
    });
    ids.item = os.itens.find(
      (i) => i.itemContrato.descricao === 'Analista',
    )!.id;
    ids.apertado = os.itens.find(
      (i) => i.itemContrato.descricao === 'Apertado',
    )!.id;
    const ciclo = await prisma.periodoMensal.create({
      data: {
        referencia: `${PREFIXO}-2021-03`,
        nome: 'Março 2021 (teste)',
        inicio: dia('2021-03-01'),
        fim: dia('2021-03-31'),
      },
    });
    ids.ciclo = ciclo.id;
  });

  afterAll(async () => {
    await limpar();
    await app.close();
  });

  it('#26: validar e recusar o mesmo apontamento juntos: só um passa', async () => {
    const id = await apontamento('ENVIADO');
    const rs = await Promise.all([
      como('gestor', http().post('/api/validacao/validar')).send({ ids: [id] }),
      como('gestor', http().post(`/api/validacao/${id}/recusar`)).send({
        motivo: 'Recusa de teste simultânea',
      }),
    ]);
    expect(status(rs)).toEqual([200, 400]);
    const venceu = rs.find((r) => r.status === 200)!;
    expect(await situacaoDe(id)).toBe(
      venceu.body.status ?? venceu.body[0]?.status,
    );
  });

  it('#26: validar o mesmo apontamento várias vezes juntas: só um passa', async () => {
    const id = await apontamento('ENVIADO');
    const rs = await juntos(4, () =>
      como('gestor', http().post('/api/validacao/validar')).send({ ids: [id] }),
    );
    expect(status(rs)).toEqual([200, 400, 400, 400]);
    expect(rs.find((r) => r.status === 400)!.body.message).toBe(
      'Este apontamento já foi validado ou recusado.',
    );
  });

  it('#27: desfazer a mesma recusa várias vezes juntas: só um passa', async () => {
    const id = await apontamento('REJEITADO');
    const rs = await juntos(3, () =>
      como('gestor', http().post(`/api/validacao/${id}/desfazer-recusa`)),
    );
    expect(status(rs)).toEqual([200, 400, 400]);
  });

  it('#27: desfazer duas recusas juntas não passa do saldo', async () => {
    // Perfil "Apertado" com 8h: cada recusa tem 5h; só cabe uma de volta.
    const a = await apontamento('REJEITADO', 300, ids.apertado);
    const b = await apontamento('REJEITADO', 300, ids.apertado);
    const rs = await Promise.all(
      [a, b].map((id) =>
        como('gestor', http().post(`/api/validacao/${id}/desfazer-recusa`)),
      ),
    );
    expect(status(rs)).toEqual([200, 400]);
    expect(rs.find((r) => r.status === 400)!.body.message).toContain('saldo');
  });

  it('#28: fechar o período junto com desfazer validações: nada fica pendente num período fechado', async () => {
    await prisma.apontamento.updateMany({
      where: {
        itemOs: { ordemServico: { numero: { startsWith: PREFIXO } } },
        status: 'ENVIADO',
      },
      data: { status: 'REJEITADO', motivoRejeicao: 'Limpeza do teste' },
    });
    const validados = await Promise.all(
      [1, 2, 3, 4].map(() => apontamento('VALIDADO')),
    );
    const [fechar, ...desfazer] = await Promise.all([
      como('admin', http().post(`/api/periodos/${ids.ciclo}/fechar`)),
      ...validados.map((id) =>
        como('gestor', http().post(`/api/validacao/${id}/desfazer`)),
      ),
    ]);
    expect([200, 400]).toContain(fechar.status);
    for (const r of desfazer) expect([200, 400]).toContain(r.status);
    const ciclo = await prisma.periodoMensal.findUniqueOrThrow({
      where: { id: ids.ciclo },
    });
    const pendentes = await prisma.apontamento.count({
      where: { id: { in: validados }, status: 'ENVIADO' },
    });
    // Ou o período fechou e nenhum desfazer passou, ou o fechamento foi recusado.
    if (ciclo.status === 'FECHADO') expect(pendentes).toBe(0);
    else expect(fechar.status).toBe(400);
  });

  it('#28: registrar horas enquanto o período fecha: o registro não entra no período fechado', async () => {
    await prisma.periodoMensal.update({
      where: { id: ids.ciclo },
      data: { status: 'ABERTO', fechadoEm: null, fechadoPorId: null },
    });
    await prisma.linhaFaturamento.deleteMany({
      where: { periodoFaturamento: { periodoMensalId: ids.ciclo } },
    });
    await prisma.apontamento.updateMany({
      where: { periodoFaturamento: { periodoMensalId: ids.ciclo } },
      data: { periodoFaturamentoId: null },
    });
    await prisma.periodoFaturamento.deleteMany({
      where: { periodoMensalId: ids.ciclo },
    });
    await prisma.apontamento.updateMany({
      where: {
        itemOs: { ordemServico: { numero: { startsWith: PREFIXO } } },
        status: 'ENVIADO',
      },
      data: { status: 'REJEITADO', motivoRejeicao: 'Limpeza do teste' },
    });
    const [fechar, registro] = await Promise.all([
      como('admin', http().post(`/api/periodos/${ids.ciclo}/fechar`)),
      como('ana', http().post('/api/apontamentos')).send({
        itemOsId: ids.item,
        data: '2021-03-30',
        entrada: '08:00',
        saida: '12:00',
        descricao: 'Registro durante o fechamento',
      }),
    ]);
    const ciclo = await prisma.periodoMensal.findUniqueOrThrow({
      where: { id: ids.ciclo },
    });
    const pendentes = await prisma.apontamento.count({
      where: { data: dia('2021-03-30'), pessoaId: ids.ana, status: 'ENVIADO' },
    });
    if (ciclo.status === 'FECHADO') {
      expect(pendentes).toBe(0);
      expect(registro.status).toBe(400);
    } else {
      expect(fechar.status).toBe(400);
    }
  });
});
