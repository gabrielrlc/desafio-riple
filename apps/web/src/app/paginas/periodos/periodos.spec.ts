import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CHAVE_SESSAO } from '../../core/acesso/sessao.service';
import { ResumoPeriodo } from '../../core/api/periodos.service';
import { Periodos } from './periodos';

function periodo(id: string, extra: Partial<ResumoPeriodo> = {}): ResumoPeriodo {
  return {
    id,
    nome: 'Novembro/Dezembro 2026',
    inicio: '2026-11-21',
    fim: '2026-12-20',
    status: 'ABERTO',
    validados: 3,
    pendentes: 0,
    minutos: 1440,
    bloqueio: null,
    ...extra,
  };
}

const LISTA = [
  periodo('pe1'),
  periodo('pe2', {
    nome: 'Dezembro 2026/Janeiro 2027',
    inicio: '2026-12-21',
    fim: '2027-01-20',
    validados: 0,
    minutos: 0,
    bloqueio: 'Período em andamento',
  }),
  periodo('pe0', { nome: 'Outubro/Novembro 2026', status: 'FECHADO' }),
];

describe('Períodos', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  async function abrir(lista = LISTA) {
    localStorage.setItem(
      CHAVE_SESSAO,
      JSON.stringify({
        token: 't',
        usuario: {
          id: 'd1',
          nome: 'Diego Moreira',
          email: 'diego@exemplo.dev',
          perfis: ['ADMIN'],
          unidade: null,
          fornecedor: null,
        },
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'periodos', component: Periodos }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/periodos');
    http.expectOne('/api/periodos').flush(lista);
    await harness.fixture.whenStable();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  const el = () => harness.routeNativeElement as HTMLElement;
  const q = <T extends HTMLElement>(sel: string) => el().querySelector<T>(sel)!;
  const linha = (id: string) => q(`[data-periodo="${id}"]`);
  const texto = (alvo: Element | null) => alvo?.textContent?.replace(/\s+/g, ' ').trim();
  async function clicar(alvo: HTMLElement) {
    alvo.click();
    await harness.fixture.whenStable();
  }
  async function digitar(sel: string, valor: string) {
    const campo = q<HTMLInputElement>(sel);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  it('D55: indicadores de abertos, fechados, próximo a fechar e pendências', async () => {
    await abrir([periodo('pe1', { pendentes: 2 }), LISTA[1], LISTA[2]]);
    const kpis = [...el().querySelectorAll('.kpi')].map((k) =>
      [...k.children].map((c) => texto(c)).join(' | '),
    );
    expect(kpis).toEqual([
      'Abertos | 2 | períodos',
      'Fechados | 1 | valores congelados',
      'Próximo a fechar | Novembro/Dezembro 2026 | termina em 20/12/2026',
      'Pendências | 2 | apontamento(s) aguardando validação',
    ]);
  });

  it('PER-01: lista com vigência, situação, contagens e horas', async () => {
    await abrir();
    expect(texto(linha('pe1'))).toContain('21/11/2026 a 20/12/2026');
    expect(texto(linha('pe1'))).toContain('Aberto');
    expect(texto(linha('pe1'))).toContain('24h');
    expect(texto(linha('pe0'))).toContain('Fechado');
  });

  it('PER-05 e D11: mostra por que o período não fecha, sem botão', async () => {
    await abrir();
    expect(texto(linha('pe2').querySelector('[data-testid="bloqueio"]'))).toBe(
      'Período em andamento',
    );
    expect(linha('pe2').querySelector('[data-testid="btn-fechar"]')).toBeNull();
  });

  it('PER-08: Fechar período chama a rota, avisa e recarrega', async () => {
    await abrir();
    await clicar(linha('pe1').querySelector<HTMLElement>('[data-testid="btn-fechar"]')!);
    http.expectOne('/api/periodos/pe1/fechar').flush(periodo('pe1', { status: 'FECHADO' }));
    http.expectOne('/api/periodos').flush(LISTA);
    await harness.fixture.whenStable();
    expect(texto(q('[data-testid="aviso-periodos"]'))).toBe(
      'Período Novembro/Dezembro 2026 fechado.',
    );
  });

  it('PER-12: Reabrir chama a rota do período fechado', async () => {
    await abrir();
    await clicar(linha('pe0').querySelector<HTMLElement>('[data-testid="btn-reabrir"]')!);
    http.expectOne('/api/periodos/pe0/reabrir').flush(periodo('pe0'));
    http.expectOne('/api/periodos').flush(LISTA);
    await harness.fixture.whenStable();
    expect(texto(q('[data-testid="aviso-periodos"]'))).toBe(
      'Período Outubro/Novembro 2026 reaberto.',
    );
  });

  it('PER-01: Criar período envia o formulário e mostra o erro da API', async () => {
    await abrir();
    await digitar('#per-nome', '  Janeiro/Fevereiro 2027 ');
    await digitar('#per-ini', '2027-01-21');
    await digitar('#per-fim', '2027-02-20');
    q<HTMLFormElement>('[data-testid="form-periodo"]').dispatchEvent(new Event('submit'));
    await harness.fixture.whenStable();
    const req = http.expectOne('/api/periodos');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nome: 'Janeiro/Fevereiro 2027',
      inicio: '2027-01-21',
      fim: '2027-02-20',
    });
    req.flush(
      { message: 'As datas coincidem com outro período já cadastrado.' },
      { status: 400, statusText: 'Bad Request' },
    );
    await harness.fixture.whenStable();
    expect(texto(q('[data-testid="aviso-periodos"]'))).toBe(
      'As datas coincidem com outro período já cadastrado.',
    );
  });
});
