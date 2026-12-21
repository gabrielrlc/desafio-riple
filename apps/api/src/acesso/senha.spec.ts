import { conferirSenha, gerarHashSenha } from './senha.js';

describe('senha (login simulado, AC-11)', () => {
  it('confere a senha certa', async () => {
    const hash = await gerarHashSenha('senha-de-teste');
    await expect(conferirSenha('senha-de-teste', hash)).resolves.toBe(true);
  });

  it('recusa a senha errada', async () => {
    const hash = await gerarHashSenha('senha-de-teste');
    await expect(conferirSenha('outra', hash)).resolves.toBe(false);
  });

  it('gera hashes diferentes para a mesma senha (sal aleatório)', async () => {
    const [a, b] = await Promise.all([gerarHashSenha('x'), gerarHashSenha('x')]);
    expect(a).not.toBe(b);
  });

  it('recusa hash em formato desconhecido', async () => {
    await expect(conferirSenha('x', 'md5$abc')).resolves.toBe(false);
  });
});
