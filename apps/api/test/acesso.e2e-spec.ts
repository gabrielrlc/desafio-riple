import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Perfis } from '../src/acesso/perfis.decorator.js';
import { gerarHashSenha } from '../src/acesso/senha.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Rotas só deste teste, para provar o controle por perfil antes de existirem
// as rotas reais dos outros módulos.
@Controller('teste-acesso')
class RotasDeTeste {
  @Perfis('ADMIN')
  @Get('admin')
  admin() {
    return { ok: true };
  }

  @Perfis('GESTOR')
  @Get('gestor')
  gestor() {
    return { ok: true };
  }
}

// Exige o Postgres no ar com as migrations aplicadas.
describe('Acesso (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const SENHA = 'senha-de-teste';
  const CPFS = ['00000000091', '00000000092', '00000000093'];
  const emails = {
    duplo: 'duplo.teste@exemplo.dev',
    ate: 'ate.teste@exemplo.dev',
    inativo: 'inativo.teste@exemplo.dev',
  };

  const entrar = (email: string, senha = SENHA) =>
    request(app.getHttpServer()).post('/api/acesso/login').send({ email, senha });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RotasDeTeste],
    }).compile();
    app = modulo.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.pessoa.deleteMany({ where: { cpf: { in: CPFS } } });
    const senhaHash = await gerarHashSenha(SENHA);
    await prisma.pessoa.createMany({
      data: [
        { nome: 'Duplo Teste', email: emails.duplo, cpf: CPFS[0], senhaHash, perfis: ['GESTOR', 'ADMIN'] },
        { nome: 'Ate Teste', email: emails.ate, cpf: CPFS[1], senhaHash, perfis: ['ATE'] },
        { nome: 'Inativo Teste', email: emails.inativo, cpf: CPFS[2], senhaHash, perfis: ['ATE'], ativo: false },
      ],
    });
  });

  afterAll(async () => {
    await prisma.pessoa.deleteMany({ where: { cpf: { in: CPFS } } });
    await app.close();
  });

  it('AC-11: entra com e-mail em qualquer caixa e devolve token e perfis, sem o hash', async () => {
    const res = await entrar('DUPLO.Teste@exemplo.dev').expect(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.usuario).toMatchObject({ email: emails.duplo, perfis: ['GESTOR', 'ADMIN'] });
    expect(res.body.usuario).not.toHaveProperty('senhaHash');
  });

  it('AC-11: senha errada e e-mail inexistente dão a mesma resposta', async () => {
    const errada = await entrar(emails.ate, 'outra').expect(401);
    const inexistente = await entrar('ninguem@exemplo.dev').expect(401);
    expect(errada.body.message).toBe('E-mail ou senha inválidos.');
    expect(inexistente.body.message).toBe(errada.body.message);
  });

  it('AC-11: sem e-mail ou senha responde 400', async () => {
    await request(app.getHttpServer()).post('/api/acesso/login').send({ email: emails.ate }).expect(400);
  });

  it('AC-08: pessoa desativada não entra', async () => {
    const res = await entrar(emails.inativo).expect(401);
    expect(res.body.message).toBe('Usuário desativado. Procure o administrador.');
  });

  it('AC-08: sessão de quem foi desativado depois para de valer', async () => {
    const { body } = await entrar(emails.ate).expect(200);
    const eu = () => request(app.getHttpServer()).get('/api/acesso/eu').set('Authorization', `Bearer ${body.token}`);
    await eu().expect(200);
    await prisma.pessoa.update({ where: { email: emails.ate }, data: { ativo: false } });
    try {
      await eu().expect(401);
    } finally {
      await prisma.pessoa.update({ where: { email: emails.ate }, data: { ativo: true } });
    }
  });

  it('AC-02: quem tem Gestor e Administrador é atendido nas rotas dos dois perfis', async () => {
    const { body } = await entrar(emails.duplo).expect(200);
    const auth = `Bearer ${body.token}`;
    await request(app.getHttpServer()).get('/api/teste-acesso/admin').set('Authorization', auth).expect(200);
    await request(app.getHttpServer()).get('/api/teste-acesso/gestor').set('Authorization', auth).expect(200);
  });

  it('AC-02: Profissional recebe 403 em rota de Gestor', async () => {
    const { body } = await entrar(emails.ate).expect(200);
    await request(app.getHttpServer())
      .get('/api/teste-acesso/gestor')
      .set('Authorization', `Bearer ${body.token}`)
      .expect(403);
  });

  it('sem token ou com token inválido responde 401; health segue público', async () => {
    await request(app.getHttpServer()).get('/api/acesso/eu').expect(401);
    await request(app.getHttpServer()).get('/api/acesso/eu').set('Authorization', 'Bearer abc').expect(401);
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });

  it('#32: depois de 5 senhas erradas no minuto, o login responde 429', async () => {
    const email = 'bloqueio.teste@exemplo.dev';
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer()).post('/api/acesso/login').send({ email, senha: 'errada' }).expect(401);
    }
    const res = await request(app.getHttpServer()).post('/api/acesso/login').send({ email, senha: 'errada' }).expect(429);
    expect(res.body.message).toBe('Muitas tentativas. Tente de novo em 60 segundos.');
  });
});
