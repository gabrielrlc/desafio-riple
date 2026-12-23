import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { CHAVE_SESSAO } from './core/acesso/sessao.service';
import { SESSAO_ATE, SESSAO_GESTOR } from './core/acesso/testes';

const TELA_OS_CARREGA = ['/api/os', '/api/contratos', '/api/unidades', '/api/pessoas'];
const TELAS_ATE_CARREGAM = ['/api/apontamentos/opcoes', '/api/apontamentos'];

describe('rotas e shell', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
  });

  afterEach(() => {
    const http = TestBed.inject(HttpTestingController);
    // A tela de OS (primeira do gestor) carrega as listas ao abrir; aqui só importa a rota.
    http.match((r) => TELA_OS_CARREGA.includes(r.url) || TELAS_ATE_CARREGAM.includes(r.url));
    http.verify();
    localStorage.clear();
  });

  it('sem sessão, manda para /entrar', async () => {
    const harness = await RouterTestingHarness.create('/');
    expect(TestBed.inject(Router).url).toBe('/entrar');
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toBe('Entrar');
  });

  it('trocar de tela volta a rolagem ao topo antes de desenhar a tela nova', async () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    const rolar = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    try {
      const harness = await RouterTestingHarness.create('/');
      rolar.mockClear();
      await harness.navigateByUrl('/faturamento');
      expect(rolar).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
    } finally {
      rolar.mockRestore();
      TestBed.inject(HttpTestingController).match(() => true);
    }
  });

  it('com sessão de gestor, abre a primeira tela do menu no shell', async () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    const harness = await RouterTestingHarness.create('/');
    const el = harness.fixture.nativeElement as HTMLElement;

    expect(TestBed.inject(Router).url).toBe('/os');
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toBe('Ordens de serviço');
    expect(el.querySelector('.crumb')?.textContent).toBe('Ordens de serviço');
    expect([...el.querySelectorAll('.side nav a')].map((a) => a.textContent?.trim())).toEqual([
      'Ordens de serviço',
      'Validação de horas',
      'Faturamento',
    ]);
    expect(el.querySelector('.foot')?.textContent).toBe('Gerência de Sistemas');
    expect(el.querySelector('.avatar')?.textContent).toBe('CM');
  });

  it('profissional abre Registrar horas e Meus apontamentos', async () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_ATE));
    const harness = await RouterTestingHarness.create('/');
    expect(TestBed.inject(Router).url).toBe('/apontar');
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toBe('Registrar horas');
    await harness.navigateByUrl('/meus');
    expect(harness.routeNativeElement?.querySelector('h2')?.textContent).toBe('Meus apontamentos');
  });

  it('gestor não abre tela só de administrador', async () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    await RouterTestingHarness.create('/fornecedores');
    expect(TestBed.inject(Router).url).toBe('/os');
  });

  it('logado em /entrar vai para a primeira tela', async () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    await RouterTestingHarness.create('/entrar');
    expect(TestBed.inject(Router).url).toBe('/os');
  });

  it('Sair no menu do usuário apaga a sessão e volta ao login', async () => {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(SESSAO_GESTOR));
    const harness = await RouterTestingHarness.create('/');
    const el = harness.fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('.user-btn')!.click();
    await harness.fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.menu .sair')!.click();
    await harness.fixture.whenStable();

    expect(localStorage.getItem(CHAVE_SESSAO)).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/entrar');
  });
});
