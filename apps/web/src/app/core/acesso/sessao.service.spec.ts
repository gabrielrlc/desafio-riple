import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CHAVE_SESSAO, SessaoService } from './sessao.service';
import { SESSAO_GESTOR, USUARIO_GESTOR } from './testes';

describe('SessaoService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('login guarda a sessão no signal e no localStorage', () => {
    const sessao = TestBed.inject(SessaoService);
    expect(sessao.autenticado()).toBe(false);

    sessao.login('gestor@exemplo.dev', 'riple123').subscribe();
    const req = http.expectOne('/api/acesso/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'gestor@exemplo.dev', senha: 'riple123' });
    req.flush(SESSAO_GESTOR);

    expect(sessao.autenticado()).toBe(true);
    expect(sessao.usuario()).toEqual(USUARIO_GESTOR);
    expect(sessao.perfis()).toEqual(['GESTOR']);
    expect(sessao.rotaInicial()).toBe('/os');
    expect(JSON.parse(localStorage.getItem(CHAVE_SESSAO)!)).toEqual(SESSAO_GESTOR);
  });

  it('sair apaga a sessão', () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    const sessao = TestBed.inject(SessaoService);
    expect(sessao.autenticado()).toBe(true);

    sessao.sair();

    expect(sessao.autenticado()).toBe(false);
    expect(sessao.usuario()).toBeNull();
    expect(localStorage.getItem(CHAVE_SESSAO)).toBeNull();
  });

  it('recarrega a sessão guardada e atualiza o usuário com /eu', () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    const sessao = TestBed.inject(SessaoService);

    sessao.atualizar();
    http.expectOne('/api/acesso/eu').flush({ ...USUARIO_GESTOR, perfis: ['GESTOR', 'ADMIN'] });

    expect(sessao.perfis()).toEqual(['GESTOR', 'ADMIN']);
    expect(sessao.token()).toBe('tok-123');
  });

  it('sai se /eu responder 401', () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    const sessao = TestBed.inject(SessaoService);

    sessao.atualizar();
    http
      .expectOne('/api/acesso/eu')
      .flush({ message: 'Sessão inválida.' }, { status: 401, statusText: 'Unauthorized' });

    expect(sessao.autenticado()).toBe(false);
  });
});
