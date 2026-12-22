import { avaliarLogin, temAlgumPerfil } from './acesso.js';

describe('AC-02 vários perfis', () => {
  it('AC-02: quem tem Gestor e Administrador passa numa rota de Administrador', () => {
    expect(temAlgumPerfil(['GESTOR', 'ADMIN'], ['ADMIN'])).toBe(true);
  });

  it('AC-02: quem tem Gestor e Administrador passa numa rota de Gestor', () => {
    expect(temAlgumPerfil(['GESTOR', 'ADMIN'], ['GESTOR'])).toBe(true);
  });

  it('AC-02: Profissional não passa numa rota de Gestor', () => {
    expect(temAlgumPerfil(['ATE'], ['GESTOR'])).toBe(false);
  });

  it('AC-02: rota sem perfil exigido atende qualquer pessoa com sessão', () => {
    expect(temAlgumPerfil(['ATE'], [])).toBe(true);
  });

  it('AC-02: pessoa sem perfil nenhum não passa em rota com perfil exigido', () => {
    expect(temAlgumPerfil([], ['ADMIN'])).toBe(false);
  });
});

describe('AC-11 login e AC-08 pessoa desativada', () => {
  it('AC-11: pessoa ativa com a senha certa entra', () => {
    expect(avaliarLogin({ ativo: true }, true)).toEqual({ ok: true });
  });

  it('AC-11: senha errada dá erro de credenciais', () => {
    expect(avaliarLogin({ ativo: true }, false)).toEqual({ ok: false, motivo: 'credenciais' });
  });

  it('AC-11: e-mail que não existe dá o mesmo erro de credenciais', () => {
    expect(avaliarLogin(null, false)).toEqual({ ok: false, motivo: 'credenciais' });
  });

  it('AC-08: pessoa desativada com a senha certa não entra', () => {
    expect(avaliarLogin({ ativo: false }, true)).toEqual({ ok: false, motivo: 'desativado' });
  });

  it('AC-08: pessoa desativada com a senha errada recebe só o erro de credenciais', () => {
    expect(avaliarLogin({ ativo: false }, false)).toEqual({ ok: false, motivo: 'credenciais' });
  });
});
