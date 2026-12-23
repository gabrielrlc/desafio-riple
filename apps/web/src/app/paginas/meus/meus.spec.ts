import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Apontamento } from '../../core/api/apontamento.service';
import { Meus } from './meus';

@Component({ template: '' })
class Vazia {}

function apontamento(id: string, extra: Partial<Apontamento> = {}): Apontamento {
  return {
    id,
    data: '2026-12-10',
    itemOsId: 'io1',
    os: { id: 'os1', numero: 'OS 0001/2026' },
    perfil: 'Analista de sistemas pleno',
    entrada: '08:00',
    saida: '17:00',
    descricao: 'Desenvolvimento da tela',
    status: 'ENVIADO',
    motivoRejeicao: null,
    justificativaAjuste: null,
    recusaDesfeita: false,
    minutosAlmoco: 60,
    minutosTrabalhados: 480,
    minutosRegulares: 480,
    minutosBanco: 0,
    minutosExtra: 0,
    minutosFaturaveis: null,
    ...extra,
  };
}

const LISTA: Apontamento[] = [
  apontamento('a3', { data: '2026-12-12' }),
  apontamento('a2', {
    data: '2026-12-11',
    entrada: '07:00',
    saida: '20:00',
    minutosTrabalhados: 720,
    minutosBanco: 120,
    minutosExtra: 120,
    status: 'VALIDADO',
    minutosFaturaveis: 780,
  }),
  apontamento('a1', {
    data: '2026-12-10',
    entrada: '09:00',
    saida: '18:30',
    minutosTrabalhados: 510,
    status: 'REJEITADO',
    motivoRejeicao: 'Horário não confere com a catraca.',
  }),
];

describe('Meus apontamentos', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'meus', component: Meus },
          { path: 'apontar', component: Vazia },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  const el = () => harness.routeNativeElement as HTMLElement;

  async function abrir(lista = LISTA) {
    await harness.navigateByUrl('/meus');
    http.expectOne('/api/apontamentos').flush(lista);
    await harness.fixture.whenStable();
  }

  function linha(id: string): HTMLElement {
    return el().querySelector<HTMLElement>(`[data-apontamento="${id}"]`)!;
  }

  /** Texto do elemento com os pedaços (etiquetas, rótulos) separados por espaço. */
  function textoSeparado(no: Element): string {
    const pedacos: string[] = [];
    const w = document.createTreeWalker(no, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) pedacos.push(w.currentNode.textContent ?? '');
    return pedacos.join(' ').replace(/\s+/g, ' ').trim();
  }

  function celulas(id: string): string[] {
    return [...linha(id).querySelectorAll('td')].map(textoSeparado);
  }

  it('D55: indicadores com a contagem por situação e as horas faturadas', async () => {
    await abrir();
    const kpis = [...el().querySelectorAll('.kpi')].map(textoSeparado);
    expect(kpis).toEqual([
      'Aguardando validação 1 apontamento(s)',
      'Validados 1 13h faturadas',
      'Recusados 1 veja o motivo na lista',
      'Registrados 3 no total',
    ]);
  });

  it('lista com data, OS, horário, trabalhadas, divisão, faturadas e situação', async () => {
    await abrir();
    expect(el().querySelector('h2')?.textContent).toBe('Meus apontamentos');
    expect(el().querySelector('.sub')?.textContent?.trim().replace(/\s+/g, ' ')).toBe(
      'Acompanhe a situação das horas que você registrou. Para corrigir um registro, fale com a gestão da ordem de serviço.',
    );
    expect(celulas('a3')).toEqual([
      '12/12/2026',
      'OS 0001/2026',
      '08:00 às 17:00',
      '8h',
      '—',
      '—',
      'Aguardando validação',
    ]);
    expect(celulas('a2')).toEqual([
      '11/12/2026',
      'OS 0001/2026',
      '07:00 às 20:00',
      '12h',
      '2h banco 2h extra',
      '13h',
      'Validado',
    ]);
    expect(celulas('a1')).toEqual([
      '10/12/2026',
      'OS 0001/2026',
      '09:00 às 18:30',
      '8h30',
      '—',
      '—',
      'Recusado Motivo: Horário não confere com a catraca.',
    ]);
    expect(
      [...linha('a1').querySelectorAll('td')].map((td) => td.getAttribute('data-label')),
    ).toEqual([
      'Data',
      'Ordem de serviço',
      'Horário',
      'Trabalhadas',
      'Divisão',
      'Faturadas',
      'Situação',
    ]);
  });

  it('badges por situação, "—" em cinza até validar e o motivo só no recusado', async () => {
    await abrir();
    const badge = (id: string) => linha(id).querySelector('[data-testid="situacao"]')!.classList;
    expect(badge('a3')).toContain('info');
    expect(badge('a2')).toContain('ok');
    expect(badge('a1')).toContain('err');
    expect(linha('a3').querySelector('[data-testid="faturadas"] .muted')?.textContent).toBe('—');
    expect(linha('a2').querySelector('[data-testid="faturadas"] .muted')).toBeNull();
    expect(linha('a1').querySelector('[data-testid="motivo"]')?.classList).toContain('hint');
    expect(linha('a3').querySelector('[data-testid="motivo"]')).toBeNull();
  });

  it('P5: mostra a justificativa do ajuste feito pela gestão', async () => {
    await abrir([apontamento('a9', { justificativaAjuste: 'Saiu às 16h, e não às 17h' })]);
    expect(linha('a9').querySelector('[data-testid="ajuste"]')?.textContent?.trim()).toBe(
      'Ajustado pela gestão: Saiu às 16h, e não às 17h',
    );
    expect(linha('a9').querySelector('[data-testid="ajuste"]')?.classList).toContain('hint');
  });

  it('P9: mostra que a gestão desfez a recusa', async () => {
    await abrir([apontamento('a8', { recusaDesfeita: true })]);
    expect(linha('a8').querySelector('[data-testid="recusa-desfeita"]')?.textContent?.trim()).toBe(
      'A gestão desfez a recusa',
    );
  });

  it('P1: o profissional só acompanha, sem corrigir nem excluir', async () => {
    await abrir();
    expect(el().querySelectorAll('button').length).toBe(0);
    expect(el().querySelector('.sub')?.textContent?.trim().replace(/\s+/g, ' ')).toBe(
      'Acompanhe a situação das horas que você registrou. Para corrigir um registro, fale com a gestão da ordem de serviço.',
    );
  });

  it('mostra a lista vazia', async () => {
    await abrir([]);
    expect(el().querySelector('[data-testid="lista-vazia"]')?.textContent?.trim()).toBe(
      'Nenhum apontamento.',
    );
  });

  it('mostra o erro quando a lista não carrega', async () => {
    await harness.navigateByUrl('/meus');
    http
      .expectOne('/api/apontamentos')
      .flush({ message: 'Falhou.' }, { status: 500, statusText: 'Server Error' });
    await harness.fixture.whenStable();
    expect(el().querySelector('[data-testid="erro-lista"]')?.textContent?.trim()).toBe('Falhou.');
    expect(el().querySelector('[data-testid="tabela-meus"]')).toBeNull();
  });
});
