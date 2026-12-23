import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CHAVE_SESSAO } from '../../core/acesso/sessao.service';
import { Faturamento as Dados, Periodo } from '../../core/api/periodos.service';
import { Faturamento } from './faturamento';

const PERIODOS: Periodo[] = [
  {
    id: 'pe1',
    nome: 'Novembro/Dezembro 2026',
    inicio: '2026-11-21',
    fim: '2026-12-20',
    status: 'ABERTO',
  },
  {
    id: 'pe2',
    nome: 'Dezembro 2026/Janeiro 2027',
    inicio: '2026-12-21',
    fim: '2027-01-20',
    status: 'ABERTO',
  },
];

const DADOS: Dados = {
  periodo: PERIODOS[0],
  linhas: [
    {
      pessoa: { id: 'p1', nome: 'Ana Ribeiro' },
      perfil: 'Analista de sistemas pleno',
      os: { id: 'os1', numero: 'OS 0001/2026' },
      itemOsId: 'io1',
      minutosRegulares: 960,
      minutosBanco: 0,
      minutosExtra: 0,
      minutosFaturaveis: 960,
      valorHora: '150.00',
      valor: '2400.00',
    },
  ],
  minutos: 960,
  profissionais: 1,
  valor: '2400.00',
};

describe('Faturamento', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  async function abrir() {
    localStorage.setItem(
      CHAVE_SESSAO,
      JSON.stringify({
        token: 't',
        usuario: {
          id: 'g1',
          nome: 'Carla Mendes',
          email: 'carla@exemplo.dev',
          perfis: ['GESTOR'],
          unidade: { id: 'u1', nome: 'Gerência de Sistemas', sigla: 'GSIS' },
          fornecedor: null,
        },
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'faturamento', component: Faturamento }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/faturamento');
    http.expectOne('/api/faturamento/periodos').flush(PERIODOS);
    http.expectOne('/api/faturamento/pe1').flush(DADOS);
    await harness.fixture.whenStable();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  const el = () => harness.routeNativeElement as HTMLElement;
  const q = <T extends HTMLElement>(sel: string) => el().querySelector<T>(sel)!;
  const texto = (sel: string) => q(sel)?.textContent?.replace(/\s+/g, ' ').trim();

  it('FAT-02: abre no primeiro período com indicadores e linhas', async () => {
    await abrir();
    expect(texto('[data-testid="kpi-situacao"]')).toBe('Aberto');
    expect(texto('[data-testid="kpi-horas"]')).toBe('16h');
    expect(texto('[data-testid="kpi-profissionais"]')).toBe('1');
    expect(texto('[data-testid="kpi-valor"]')).toBe('R$ 2.400,00');
    // D55: cada indicador traz a linha de contexto.
    expect(texto('[data-testid="kpi-situacao-contexto"]')).toBe('prévia, ainda pode mudar');
    expect(texto('[data-testid="kpi-linhas"]')).toBe('1 linha(s) de faturamento');
    expect(texto('[data-testid="kpi-vigencia"]')).toMatch(
      /^\d{2}\/\d{2}\/\d{4} a \d{2}\/\d{2}\/\d{4}$/,
    );
    expect(texto('[data-testid="linha-faturamento"]')).toContain('Ana Ribeiro');
    expect(texto('[data-testid="linha-faturamento"]')).toContain('R$ 150,00');
    expect(texto('[data-testid="total"]')).toBe('R$ 2.400,00');
  });

  it('FAT-04: período aberto aparece como prévia; fechado, sem o selo', async () => {
    await abrir();
    expect(texto('[data-testid="previa"]')).toBe('Prévia');
    const sel = q<HTMLSelectElement>('[data-testid="sel-periodo"]');
    sel.value = 'pe2';
    sel.dispatchEvent(new Event('change'));
    http.expectOne('/api/faturamento/pe2').flush({
      ...DADOS,
      periodo: { ...PERIODOS[1], status: 'FECHADO' },
      linhas: [],
      minutos: 0,
      profissionais: 0,
      valor: '0.00',
    });
    await harness.fixture.whenStable();
    expect(q('[data-testid="previa"]')).toBeNull();
    expect(texto('[data-testid="kpi-situacao"]')).toBe('Fechado');
    expect(texto('[data-testid="kpi-situacao-contexto"]')).toBe('valores congelados');
    expect(texto('[data-testid="sem-horas"]')).toBe('Nenhuma hora validada neste período.');
  });
});
