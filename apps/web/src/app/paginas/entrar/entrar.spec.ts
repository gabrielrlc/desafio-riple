import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SESSAO_GESTOR } from '../../core/acesso/testes';
import { ERRO_REDE, Entrar } from './entrar';

describe('Entrar', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Entrar],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  async function preencherEEnviar(email: string, senha: string) {
    const fixture = TestBed.createComponent(Entrar);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const campoEmail = el.querySelector<HTMLInputElement>('#login-email')!;
    const campoSenha = el.querySelector<HTMLInputElement>('#login-senha')!;
    campoEmail.value = email;
    campoEmail.dispatchEvent(new Event('input'));
    campoSenha.value = senha;
    campoSenha.dispatchEvent(new Event('input'));
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    return { fixture, el };
  }

  it('tem labels ligados aos campos', async () => {
    const fixture = TestBed.createComponent(Entrar);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('label[for="login-email"]')?.textContent).toContain('E-mail');
    expect(el.querySelector('label[for="login-senha"]')?.textContent).toContain('Senha');
    expect(el.querySelector('datalist')).toBeNull();
  });

  it('mostra a mensagem de erro da API e desabilita o botão enquanto envia', async () => {
    const { fixture, el } = await preencherEEnviar('gestor@exemplo.dev', 'errada');
    expect(el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);

    http
      .expectOne('/api/acesso/login')
      .flush(
        { message: 'E-mail ou senha inválidos.' },
        { status: 401, statusText: 'Unauthorized' },
      );
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="erro-login"]')?.textContent?.trim()).toBe(
      'E-mail ou senha inválidos.',
    );
    expect(el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });

  it('mostra erro de conexão quando a rede falha', async () => {
    const { fixture, el } = await preencherEEnviar('gestor@exemplo.dev', 'riple123');
    http.expectOne('/api/acesso/login').error(new ProgressEvent('error'), { status: 0 });
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="erro-login"]')?.textContent?.trim()).toBe(ERRO_REDE);
  });

  it('com login certo vai para a primeira tela do menu', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await preencherEEnviar('gestor@exemplo.dev', 'riple123');
    http.expectOne('/api/acesso/login').flush(SESSAO_GESTOR);
    expect(navegar).toHaveBeenCalledWith('/os');
  });
});
