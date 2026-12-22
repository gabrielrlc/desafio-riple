import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { sessaoInterceptor } from './sessao.interceptor';
import { CHAVE_SESSAO, SessaoService } from './sessao.service';
import { SESSAO_GESTOR } from './testes';

describe('sessaoInterceptor', () => {
  let http: HttpTestingController;
  let cliente: HttpClient;
  let router: Router;

  beforeEach(() => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([sessaoInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    cliente = TestBed.inject(HttpClient);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('põe o header Authorization com o token', () => {
    cliente.get('/api/qualquer').subscribe();
    const req = http.expectOne('/api/qualquer');
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok-123');
    req.flush({});
  });

  it('em 401 desloga e vai para /entrar', () => {
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const sessao = TestBed.inject(SessaoService);

    cliente.get('/api/qualquer').subscribe({ error: () => undefined });
    http
      .expectOne('/api/qualquer')
      .flush({ message: 'x' }, { status: 401, statusText: 'Unauthorized' });

    expect(sessao.autenticado()).toBe(false);
    expect(localStorage.getItem(CHAVE_SESSAO)).toBeNull();
    expect(navegar).toHaveBeenCalledWith('/entrar');
  });

  it('401 no próprio login não desloga nem navega', () => {
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const sessao = TestBed.inject(SessaoService);

    cliente.post('/api/acesso/login', {}).subscribe({ error: () => undefined });
    const req = http.expectOne('/api/acesso/login');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(
      { message: 'E-mail ou senha inválidos.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(sessao.autenticado()).toBe(true);
    expect(navegar).not.toHaveBeenCalled();
  });
});
