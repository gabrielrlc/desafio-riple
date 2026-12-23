import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CHAVE_SESSAO, Sessao } from '../../core/acesso/sessao.service';
import { ApontamentoParaValidar, ListaValidacao } from '../../core/api/validacao.service';
import { Validacao } from './validacao';

function sessao(perfis: Sessao['usuario']['perfis']): Sessao {
  return {
    token: 't',
    usuario: {
      id: 'g1',
      nome: 'Carla Mendes',
      email: 'carla@exemplo.dev',
      perfis,
      unidade: { id: 'u1', nome: 'Gerência de Sistemas', sigla: 'GSIS' },
      fornecedor: null,
    },
  };
}

function apt(id: string, extra: Partial<ApontamentoParaValidar> = {}): ApontamentoParaValidar {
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
    pessoa: { id: 'p1', nome: 'Ana Ribeiro' },
    avaliadoPor: null,
    avaliadoEm: null,
    periodo: { id: 'p1', nome: 'Novembro/Dezembro 2026', fechado: false },
    percentualExtra: 150,
    minutosAFaturar: 480,
    ...extra,
  };
}

const LISTA: ListaValidacao = {
  pendentes: [
    apt('a1'),
    apt('a2', {
      data: '2026-12-11',
      saida: '20:00',
      minutosTrabalhados: 660,
      minutosBanco: 120,
      minutosExtra: 60,
      minutosAFaturar: 690,
      pessoa: { id: 'p2', nome: 'Bruno Castro' },
    }),
  ],
  validados: [
    apt('v1', { data: '2026-12-09', status: 'VALIDADO', minutosFaturaveis: 480 }),
    apt('v2', {
      data: '2026-11-12',
      status: 'VALIDADO',
      minutosFaturaveis: 480,
      periodo: { id: 'pf', nome: 'Outubro/Novembro 2026', fechado: true },
    }),
  ],
  recusados: [
    apt('r1', {
      data: '2026-12-08',
      status: 'REJEITADO',
      motivoRejeicao: 'Horário não confere com a agenda',
      avaliadoPor: { id: 'g1', nome: 'Carla Mendes' },
      avaliadoEm: '2026-12-15T13:00:00.000Z',
      pessoa: { id: 'p2', nome: 'Bruno Castro' },
    }),
    apt('r2', {
      data: '2026-11-10',
      status: 'REJEITADO',
      motivoRejeicao: 'Atividade fora do escopo',
      periodo: { id: 'pf', nome: 'Outubro/Novembro 2026', fechado: true },
    }),
  ],
};

const PERIODOS = [
  {
    id: 'pf',
    nome: 'Outubro/Novembro 2026',
    inicio: '2026-10-21',
    fim: '2026-11-20',
    status: 'FECHADO',
  },
  {
    id: 'p2',
    nome: 'Dezembro/Janeiro 2027',
    inicio: '2026-12-21',
    fim: '2027-01-20',
    status: 'ABERTO',
  },
  {
    id: 'p1',
    nome: 'Novembro/Dezembro 2026',
    inicio: '2026-11-21',
    fim: '2026-12-20',
    status: 'ABERTO',
  },
];

describe('Validação de horas', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  async function abrir(perfis: Sessao['usuario']['perfis'] = ['GESTOR'], lista = LISTA) {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao(perfis)));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'validacao', component: Validacao }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/validacao');
    http.expectOne('/api/validacao').flush(lista);
    http.expectOne('/api/faturamento/periodos').flush(PERIODOS);
    await harness.fixture.whenStable();
  }

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  const el = () => harness.routeNativeElement as HTMLElement;
  const q = <T extends HTMLElement>(sel: string) => el().querySelector<T>(sel)!;
  const texto = (sel: string) => q(sel).textContent?.replace(/\s+/g, ' ').trim();
  const linha = (id: string) => q(`[data-apontamento="${id}"]`);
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
  async function aba(qual: 'pend' | 'val' | 'rec') {
    await clicar(q(`[data-testid="aba-${qual}"]`));
  }
  async function escolher(sel: string, valor: string) {
    const campo = q<HTMLSelectElement | HTMLInputElement>(sel);
    campo.value = valor;
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
    await harness.fixture.whenStable();
  }
  async function recarregar(lista = LISTA) {
    http.expectOne('/api/validacao').flush(lista);
    await harness.fixture.whenStable();
  }

  it('APR-02: indicadores, pendentes com banco e extra em etiquetas e validados', async () => {
    await abrir();
    expect(texto('[data-testid="subtitulo"]')).toBe(
      'Horas registradas pelos profissionais das ordens de serviço da sua unidade.',
    );
    expect(texto('[data-testid="kpi-pendentes"]')).toBe('2');
    expect(texto('[data-testid="kpi-horas"]')).toBe('19h30');
    expect(texto('[data-testid="kpi-extra"]')).toBe('1h');
    // D55: a extra já mostra quanto vira ao validar (1h a 150% = 1h30).
    expect(texto('[data-testid="kpi-extra-contexto"]')).toBe('vira 1h30 ao validar');
    // O período atual é o aberto mais antigo.
    expect(texto('[data-testid="kpi-periodo"]')).toBe('Novembro/Dezembro 2026');
    expect(texto('[data-testid="kpi-periodo-contexto"]')).toBe('de 21/11/2026 a 20/12/2026');
    expect(linha('a1').querySelector('.chip.nada')?.textContent?.trim()).toBe('—');
    expect(linha('a2').querySelector('.chip.banco')?.textContent?.trim()).toBe('2h banco');
    expect(linha('a2').querySelector('.chip.extra')?.textContent?.trim()).toBe('1h extra × 150%');
    await aba('val');
    expect(texto('[data-validado="v1"]')).toContain('Ana Ribeiro');
  });

  it('P3: o administrador vê o subtítulo de todas as unidades', async () => {
    await abrir(['ADMIN']);
    expect(texto('[data-testid="subtitulo"]')).toBe(
      'Horas registradas pelos profissionais das ordens de serviço de todas as unidades.',
    );
  });

  it('APR-01: Validar chama a rota e recarrega a lista', async () => {
    await abrir();
    await clicar(linha('a1').querySelector<HTMLElement>('[data-testid="btn-validar"]')!);
    const req = http.expectOne('/api/validacao/validar');
    expect(req.request.body).toEqual({ ids: ['a1'] });
    req.flush([]);
    await recarregar();
    expect(texto('[data-testid="aviso-validacao"]')).toBe('Apontamento validado.');
  });

  it('o aviso flutua sobre a tela, sem empurrar o título', async () => {
    await abrir();
    await clicar(linha('a1').querySelector<HTMLElement>('[data-testid="btn-validar"]')!);
    http.expectOne('/api/validacao/validar').flush([]);
    await recarregar();
    const aviso = q('[data-testid="aviso-validacao"]');
    expect(aviso.classList.contains('flutuante')).toBe(true);
    expect(aviso.parentElement?.querySelector('h2')).toBeNull();
  });

  it('P5: Editar no validado volta ao topo, com o formulário destacado e o foco na data', async () => {
    const rolar = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    await abrir();
    await aba('val');
    await clicar(q('[data-validado="v1"] [data-testid="btn-editar-validado"]'));
    http.expectOne('/api/validacao/v1/opcoes').flush([]);
    await harness.fixture.whenStable();
    const card = q('[data-testid="card-ajuste"]');
    expect(card.classList.contains('em-edicao')).toBe(true);
    expect(document.activeElement?.id).toBe('ed-data');
    expect(rolar).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    rolar.mockRestore();
  });

  it('APR-05: Validar selecionados fica desativado até marcar um e manda só os marcados', async () => {
    await abrir();
    const lote = () => q<HTMLButtonElement>('[data-testid="btn-lote"]');
    expect(lote().disabled).toBe(true);
    await clicar(linha('a1').querySelector<HTMLElement>('[data-testid="sel"]')!);
    expect(lote().disabled).toBe(false);
    await clicar(linha('a1').querySelector<HTMLElement>('[data-testid="sel"]')!);
    expect(lote().disabled).toBe(true);
    for (const id of ['a1', 'a2']) {
      await clicar(linha(id).querySelector<HTMLElement>('[data-testid="sel"]')!);
    }
    await clicar(q('[data-testid="btn-lote"]'));
    const req = http.expectOne('/api/validacao/validar');
    expect(req.request.body).toEqual({ ids: ['a1', 'a2'] });
    req.flush([]);
    await recarregar();
    expect(texto('[data-testid="aviso-validacao"]')).toBe('2 apontamentos validados.');
  });

  it('APR-03: Recusar abre o cartão e envia o motivo; o erro da API aparece', async () => {
    await abrir();
    await clicar(linha('a2').querySelector<HTMLElement>('[data-testid="btn-recusar"]')!);
    expect(texto('[data-testid="card-recusa"] h3')).toBe(
      'Recusar apontamento de Bruno Castro · 11/12/2026',
    );
    await digitar('#rej-motivo', 'curto');
    await clicar(q('[data-testid="btn-confirmar-recusa"]'));
    http
      .expectOne('/api/validacao/a2/recusar')
      .flush(
        { message: 'Descreva o motivo com pelo menos 10 caracteres.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await harness.fixture.whenStable();
    expect(texto('[data-testid="aviso-validacao"]')).toBe(
      'Descreva o motivo com pelo menos 10 caracteres.',
    );
    await digitar('#rej-motivo', 'Horário não confere');
    await clicar(q('[data-testid="btn-confirmar-recusa"]'));
    const req = http.expectOne('/api/validacao/a2/recusar');
    expect(req.request.body).toEqual({ motivo: 'Horário não confere' });
    req.flush({});
    await recarregar();
    expect(el().querySelector('[data-testid="card-recusa"]')).toBeNull();
    expect(texto('[data-testid="aviso-validacao"]')).toBe('Apontamento recusado.');
  });

  it('P5: Editar preenche o formulário, recalcula e envia a justificativa', async () => {
    await abrir();
    await clicar(linha('a1').querySelector<HTMLElement>('[data-testid="btn-editar"]')!);
    http.expectOne('/api/validacao/a1/opcoes').flush([
      {
        itemOsId: 'io1',
        os: { id: 'os1', numero: 'OS 0001/2026' },
        perfil: 'Analista de sistemas pleno',
      },
      {
        itemOsId: 'io2',
        os: { id: 'os1', numero: 'OS 0001/2026' },
        perfil: 'Desenvolvedor sênior',
      },
    ]);
    await harness.fixture.whenStable();
    expect(texto('[data-testid="card-ajuste"] h3')).toBe(
      'Editar apontamento de Ana Ribeiro Aguardando validação',
    );
    expect(q<HTMLSelectElement>('#ed-item').options.length).toBe(2);
    await digitar('#ed-saida', '16:00');
    expect(texto('[data-testid="ed-trabalhadas"]')).toBe('7h');
    await digitar('#ed-just', 'Saiu às 16h, segundo o profissional');
    await clicar(q('[data-testid="btn-salvar-ajuste"]'));
    const req = http.expectOne('/api/validacao/a1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      data: '2026-12-10',
      itemOsId: 'io1',
      entrada: '08:00',
      saida: '16:00',
      descricao: 'Desenvolvimento da tela',
      justificativa: 'Saiu às 16h, segundo o profissional',
    });
    req.flush({});
    await recarregar();
    expect(texto('[data-testid="aviso-validacao"]')).toBe('Apontamento de Ana Ribeiro ajustado.');
  });

  it('APR-04: Desfazer no validado chama a rota', async () => {
    await abrir();
    await aba('val');
    await clicar(q('[data-validado="v1"] [data-testid="btn-desfazer"]'));
    http.expectOne('/api/validacao/v1/desfazer').flush({});
    await recarregar();
    expect(texto('[data-testid="aviso-validacao"]')).toBe('Validação desfeita.');
  });

  it('lista vazia mostra os textos do protótipo', async () => {
    await abrir(['GESTOR'], { pendentes: [], validados: [], recusados: [] });
    expect(texto('[data-testid="sem-pendentes"]')).toBe('Nenhum apontamento aguardando validação.');
    expect(el().querySelector('[data-testid="btn-lote"]')).toBeNull();
    await aba('val');
    expect(texto('[data-testid="sem-validados"]')).toBe('Nenhum apontamento validado.');
    await aba('rec');
    expect(texto('[data-testid="sem-recusados"]')).toBe('Nenhum apontamento recusado.');
  });

  it('P7: três abas com a contagem, uma tabela por vez', async () => {
    await abrir();
    expect(texto('[data-testid="aba-pend"]')).toBe('Aguardando validação 2');
    expect(texto('[data-testid="aba-val"]')).toBe('Validados 2');
    expect(texto('[data-testid="aba-rec"]')).toBe('Recusados 2');
    expect(q('[data-testid="aba-pend"]').getAttribute('aria-selected')).toBe('true');
    expect(el().querySelector('[data-testid="tabela-validados"]')).toBeNull();
    await aba('rec');
    expect(el().querySelector('[data-testid="tabela-pendentes"]')).toBeNull();
    const r1 = q('[data-recusado="r1"]');
    expect(r1.querySelector('[data-testid="motivo"]')?.textContent?.trim()).toBe(
      'Horário não confere com a agenda',
    );
    expect(r1.querySelector('[data-testid="recusado-por"]')?.textContent?.trim()).toBe(
      'por Carla Mendes em 15/12/2026',
    );
  });

  it('P8: validado e recusado de período fechado ficam só para consulta', async () => {
    await abrir();
    await aba('val');
    const v2 = q('[data-validado="v2"]');
    expect(v2.querySelector('button')).toBeNull();
    expect(v2.querySelector('[data-testid="so-consulta"]')?.textContent?.trim()).toBe(
      'Período fechado: só consulta',
    );
    expect(v2.textContent).toContain('Outubro/Novembro 2026 · fechado');
    await aba('rec');
    expect(q('[data-recusado="r2"]').querySelector('button')).toBeNull();
    expect(q('[data-recusado="r1"] [data-testid="btn-desfazer-recusa"]')).toBeTruthy();
  });

  it('P9: Desfazer recusa chama a rota; o motivo do bloqueio aparece no aviso', async () => {
    await abrir();
    await aba('rec');
    await clicar(q('[data-recusado="r1"] [data-testid="btn-desfazer-recusa"]'));
    http
      .expectOne('/api/validacao/r1/desfazer-recusa')
      .flush(
        { message: 'Não foi possível desfazer a recusa: Saldo insuficiente na ordem de serviço.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await harness.fixture.whenStable();
    expect(texto('[data-testid="aviso-validacao"]')).toBe(
      'Não foi possível desfazer a recusa: Saldo insuficiente na ordem de serviço.',
    );
    await clicar(q('[data-recusado="r1"] [data-testid="btn-desfazer-recusa"]'));
    const req = http.expectOne('/api/validacao/r1/desfazer-recusa');
    expect(req.request.method).toBe('POST');
    req.flush({});
    await recarregar();
    expect(texto('[data-testid="aviso-validacao"]')).toBe(
      'Recusa desfeita: o apontamento voltou a aguardar validação.',
    );
  });

  it('P10: os filtros se combinam e valem para as três abas e os indicadores', async () => {
    await abrir();
    expect(texto('[data-testid="resumo-filtros"]')).toBe('Sem filtro: mostrando tudo');
    expect(q<HTMLButtonElement>('[data-testid="limpar-filtros"]').disabled).toBe(true);
    await escolher('#fv-pessoa', 'p2');
    expect(texto('[data-testid="aba-pend"]')).toBe('Aguardando validação 1');
    expect(texto('[data-testid="aba-val"]')).toBe('Validados 0');
    expect(texto('[data-testid="aba-rec"]')).toBe('Recusados 1');
    expect(texto('[data-testid="kpi-pendentes"]')).toBe('1');
    expect(texto('[data-testid="resumo-filtros"]')).toBe(
      '1 filtro(s) ativo(s), valem para as três abas',
    );
    await escolher('#fv-pessoa', '');
    await escolher('#fv-per', 'pf');
    expect(texto('[data-testid="aba-pend"]')).toBe('Aguardando validação 0');
    expect(texto('[data-testid="aba-val"]')).toBe('Validados 1');
    await escolher('#fv-de', '2026-11-11');
    expect(texto('[data-testid="aba-val"]')).toBe('Validados 1');
    expect(texto('[data-testid="aba-rec"]')).toBe('Recusados 0');
    await clicar(q('[data-testid="limpar-filtros"]'));
    expect(texto('[data-testid="aba-rec"]')).toBe('Recusados 2');
    expect(q<HTMLInputElement>('#fv-de').value).toBe('');
  });

  it('P10: as opções de filtro vêm das listas e dos períodos', async () => {
    await abrir();
    const nomes = (sel: string) =>
      [...q<HTMLSelectElement>(sel).options].map((o) => o.textContent?.trim());
    expect(nomes('#fv-pessoa')).toEqual(['Todos', 'Ana Ribeiro', 'Bruno Castro']);
    expect(nomes('#fv-os')).toEqual(['Todas', 'OS 0001/2026']);
    expect(nomes('#fv-per')).toEqual([
      'Todos',
      'Dezembro/Janeiro 2027',
      'Novembro/Dezembro 2026',
      'Outubro/Novembro 2026 (fechado)',
    ]);
  });
});
