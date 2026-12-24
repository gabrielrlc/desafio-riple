import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Contrato, Fornecedor } from '../../core/api/cadastros.service';
import { Cadastros } from './cadastros';

const FORNECEDORES: Fornecedor[] = [
  { id: 'f1', razaoSocial: 'Fornecedor Exemplo Ltda', cnpj: '11222333000181', ativo: true },
  { id: 'f2', razaoSocial: 'Empresa Inativa SA', cnpj: '11444777000161', ativo: false },
];

const CONTRATOS: Contrato[] = [
  {
    id: 'c1',
    numero: 'CT-001/2026',
    objeto: 'Testes e dados',
    fornecedor: { id: 'f1', razaoSocial: 'Fornecedor Exemplo Ltda' },
    inicio: '2026-01-01',
    fim: '2026-12-31',
    percentualHoraExtra: null,
    percentualEfetivo: 150,
    ativo: true,
    capacidadeMinutos: 108_000,
    valorTotal: '178000.00',
    itens: [
      {
        id: 'i1',
        descricao: 'Analista de testes',
        quantidadeMinutos: 60_000,
        valorHora: '90.00',
        reservadoMinutos: 12_000,
        disponivelMinutos: 48_000,
      },
      {
        id: 'i2',
        descricao: 'Analista de dados',
        quantidadeMinutos: 48_000,
        valorHora: '110.00',
        reservadoMinutos: 0,
        disponivelMinutos: 48_000,
      },
    ],
  },
];

const PESSOAS = [
  { id: 'p1', perfis: ['ATE'], ativo: true },
  { id: 'p2', perfis: ['ATE'], ativo: true },
  { id: 'p3', perfis: ['ATE'], ativo: false },
  { id: 'p4', perfis: ['GESTOR'], ativo: true },
];

/** Indicadores como "rótulo | valor | contexto". */
function kpis(el: HTMLElement): string[] {
  return [...el.querySelectorAll('.kpi')].map((k) =>
    [...k.children].map((c) => c.textContent?.replace(/\s+/g, ' ').trim()).join(' | '),
  );
}

describe('Cadastros (fornecedores e contratos)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Cadastros],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function responderListas(fornecedores = FORNECEDORES, contratos = CONTRATOS) {
    http.expectOne('/api/fornecedores').flush(fornecedores);
    http.expectOne('/api/contratos').flush(contratos);
  }

  async function abrir(
    tela: 'fornecedores' | 'contratos' = 'contratos',
  ): Promise<{ fixture: ComponentFixture<Cadastros>; el: HTMLElement }> {
    const fixture = TestBed.createComponent(Cadastros);
    fixture.componentRef.setInput('tela', tela);
    await fixture.whenStable();
    responderListas();
    // D55: o indicador de profissionais da tela Fornecedores conta as pessoas.
    if (tela === 'fornecedores') http.expectOne('/api/pessoas').flush(PESSOAS);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function botao(el: HTMLElement, texto: string): HTMLButtonElement | undefined {
    return [...el.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === texto,
    );
  }

  /** D68: o cadastro novo abre pelo botão no topo, como Nova OS e Nova pessoa. */
  async function abrirCadastro(el: HTMLElement, fixture: ComponentFixture<Cadastros>) {
    const texto =
      el.querySelector('h2')?.textContent?.trim() === 'Fornecedores'
        ? 'Novo fornecedor'
        : 'Novo contrato';
    botao(el, texto)!.click();
    await fixture.whenStable();
  }

  function digitar(el: HTMLElement, seletor: string, valor: string) {
    const campo = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  function escolher(el: HTMLElement, seletor: string, valor: string) {
    const campo = el.querySelector<HTMLSelectElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
  }

  async function preencherContrato(el: HTMLElement, fixture: ComponentFixture<Cadastros>) {
    await abrirCadastro(el, fixture);
    digitar(el, '#contr-numero', 'CT-002/2026');
    digitar(el, '#contr-objeto', 'Sustentação');
    escolher(el, '#contr-fornecedor', 'f1');
    digitar(el, '#contr-inicio', '2026-01-01');
    digitar(el, '#contr-fim', '2026-12-31');
    digitar(el, '[aria-label="Perfil profissional 1"]', 'Analista de testes');
    digitar(el, '[aria-label="Horas contratadas 1"]', '1000');
    digitar(el, '[aria-label="Valor da hora 1"]', '90');
    [...el.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.trim() === 'Adicionar perfil')!
      .click();
    await fixture.whenStable();
    digitar(el, '[aria-label="Perfil profissional 2"]', 'Analista de dados');
    digitar(el, '[aria-label="Horas contratadas 2"]', '800');
    digitar(el, '[aria-label="Valor da hora 2"]', '110.5');
  }

  it('P2: a tela Fornecedores mostra só fornecedores, com quantos contratos cada um tem', async () => {
    const { el } = await abrir('fornecedores');
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Fornecedores');
    expect(el.querySelector('[data-testid="card-contrato"]')).toBeNull();
    expect(el.querySelector('#contr-numero')).toBeNull();
    expect([...el.querySelectorAll('h3')].map((h) => h.textContent?.trim())).toEqual([
      'Fornecedores cadastrados',
    ]);

    const linhas = [...el.querySelectorAll('[data-testid="tabela-fornecedores"] tbody tr')];
    expect(
      linhas.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent?.trim())),
    ).toEqual([
      ['Fornecedor Exemplo Ltda', '11.222.333/0001-81', '1', 'Ativo'],
      ['Empresa Inativa SA', '11.444.777/0001-61', '0', 'Inativo'],
    ]);
    expect(linhas[0]!.querySelector('td')!.getAttribute('data-label')).toBe('Razão social');
  });

  it('D55: indicadores da tela Fornecedores', async () => {
    const { el } = await abrir('fornecedores');
    expect(kpis(el)).toEqual([
      'Fornecedores | 2 | cadastrados',
      'Ativos | 1 | 1 inativo(s)',
      'Contratos | 1 | com todos os fornecedores',
      'Profissionais | 2 | ligados a fornecedores',
    ]);
  });

  it('D55: indicadores da tela Contratos e o percentual da extra no título', async () => {
    const { el } = await abrir('contratos');
    expect(kpis(el)).toEqual([
      'Contratos | 1 | 2 fornecedor(es)',
      'Capacidade | 1.800h | horas contratadas',
      'Reservado em OS | 200h | 1.600h disponíveis',
      'Valor total | R$ 178.000,00 | soma dos contratos',
    ]);
    const chip = el.querySelector('[data-testid="card-contrato"] h3 .chip.extra');
    expect(chip?.textContent?.trim()).toBe('extra 150%');
  });

  it('P2: a tela Contratos mostra os contratos e o cadastro, sem fornecedores', async () => {
    const { fixture, el } = await abrir('contratos');
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Contratos');
    expect(el.querySelector('[data-testid="tabela-fornecedores"]')).toBeNull();
    expect(el.querySelector('#forn-razao')).toBeNull();

    const card = el.querySelector('[data-testid="card-contrato"]')!;
    expect(card.querySelector('h3')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'CT-001/2026 extra 150%',
    );
    const meta = card.querySelector('.meta')!.textContent!.replace(/\s+/g, ' ').trim();
    expect(meta).toBe(
      'Fornecedor Exemplo Ltda · vigência de 01/01/2026 a 31/12/2026 · hora extra a 150% · ' +
        'capacidade 1.800h · valor R$ 178.000,00',
    );
    const item = [...card.querySelectorAll('tbody tr')[0]!.querySelectorAll('td')].map((td) =>
      td.textContent?.trim(),
    );
    expect(item).toEqual(['Analista de testes', '1.000h', '200h', '800h', 'R$ 90,00']);
    expect(card.querySelector('table')!.classList).toContain('cards');

    await abrirCadastro(el, fixture);
    const opcoes = [...el.querySelectorAll<HTMLOptionElement>('#contr-fornecedor option')];
    expect(opcoes.map((o) => o.value)).toEqual(['', 'f1']);
  });

  it('envia o contrato com minutos, valor em texto e percentual vazio como null; depois recarrega e limpa', async () => {
    const { fixture, el } = await abrir();
    await preencherContrato(el, fixture);
    expect(el.querySelector<HTMLInputElement>('#contr-perc')!.placeholder).toBe('150');

    el.querySelector<HTMLFormElement>('[data-testid="form-contrato"]')!.dispatchEvent(
      new Event('submit'),
    );
    await fixture.whenStable();

    const req = http.expectOne('/api/contratos');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      numero: 'CT-002/2026',
      objeto: 'Sustentação',
      fornecedorId: 'f1',
      inicio: '2026-01-01',
      fim: '2026-12-31',
      percentualHoraExtra: null,
      itens: [
        { descricao: 'Analista de testes', quantidadeMinutos: 60_000, valorHora: '90.00' },
        { descricao: 'Analista de dados', quantidadeMinutos: 48_000, valorHora: '110.50' },
      ],
    });
    req.flush(
      { ...CONTRATOS[0], id: 'c2', numero: 'CT-002/2026' },
      { status: 201, statusText: 'Created' },
    );
    await fixture.whenStable();

    responderListas();
    await fixture.whenStable();

    expect(el.querySelector('[data-testid="aviso-contrato"]')?.textContent?.trim()).toBe(
      'Contrato CT-002/2026 cadastrado.',
    );
    expect(el.querySelector('[data-testid="aviso-contrato"]')!.classList).toContain('ok');
    // D68: salvo o contrato, o formulário fecha e o botão volta ao topo.
    expect(el.querySelector('[data-testid="form-contrato"]')).toBeNull();
    await abrirCadastro(el, fixture);
    expect(el.querySelector<HTMLInputElement>('#contr-numero')!.value).toBe('');
    expect(el.querySelectorAll('[data-testid="itens-contrato"] tbody tr')).toHaveLength(1);
  });

  it('envia o percentual quando informado', async () => {
    const { fixture, el } = await abrir();
    await preencherContrato(el, fixture);
    digitar(el, '#contr-perc', '250');
    el.querySelector<HTMLFormElement>('[data-testid="form-contrato"]')!.dispatchEvent(
      new Event('submit'),
    );
    const req = http.expectOne('/api/contratos');
    expect(req.request.body.percentualHoraExtra).toBe(250);
    req.flush(
      { message: 'Já existe contrato com este número.' },
      { status: 409, statusText: 'Conflict' },
    );
  });

  it('mostra a mensagem de erro da API e não limpa o formulário', async () => {
    const { fixture, el } = await abrir();
    await preencherContrato(el, fixture);
    el.querySelector<HTMLFormElement>('[data-testid="form-contrato"]')!.dispatchEvent(
      new Event('submit'),
    );
    http
      .expectOne('/api/contratos')
      .flush(
        { message: 'O fim da vigência deve ser depois do início.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();

    const aviso = el.querySelector('[data-testid="aviso-contrato"]')!;
    expect(aviso.textContent?.trim()).toBe('O fim da vigência deve ser depois do início.');
    expect(aviso.classList).toContain('msg');
    expect(aviso.classList).toContain('err');
    expect(el.querySelector<HTMLInputElement>('#contr-numero')!.value).toBe('CT-002/2026');
  });

  it('percentual abaixo de 100 não chega a enviar', async () => {
    const { fixture, el } = await abrir();
    await preencherContrato(el, fixture);
    digitar(el, '#contr-perc', '99');
    el.querySelector<HTMLFormElement>('[data-testid="form-contrato"]')!.dispatchEvent(
      new Event('submit'),
    );
    await fixture.whenStable();
    http.expectNone('/api/contratos');
    expect(el.querySelector('[data-testid="aviso-contrato"]')?.textContent?.trim()).toBe(
      'O percentual da hora extra não pode ser menor que 100%.',
    );
  });

  it('adicionar fornecedor envia e mostra o erro 409 da API', async () => {
    const { fixture, el } = await abrir('fornecedores');
    await abrirCadastro(el, fixture);
    digitar(el, '#forn-razao', 'Nova Empresa Ltda');
    digitar(el, '#forn-cnpj', '11.222.333/0001-81');
    el.querySelector<HTMLFormElement>('[data-testid="form-fornecedor"]')!.dispatchEvent(
      new Event('submit'),
    );
    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/fornecedores');
    expect(req.request.body).toEqual({
      razaoSocial: 'Nova Empresa Ltda',
      cnpj: '11.222.333/0001-81',
    });
    req.flush(
      { message: 'Já existe fornecedor com este CNPJ.' },
      { status: 409, statusText: 'Conflict' },
    );
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="aviso-fornecedor"]')?.textContent?.trim()).toBe(
      'Já existe fornecedor com este CNPJ.',
    );
  });

  it('remover perfil tira a linha, mas mantém pelo menos uma', async () => {
    const { fixture, el } = await abrir();
    await abrirCadastro(el, fixture);
    const linhas = () => el.querySelectorAll('[data-testid="itens-contrato"] tbody tr');
    const remover = () => [
      ...el.querySelectorAll<HTMLButtonElement>('[data-testid="itens-contrato"] button'),
    ];
    expect(remover()[0]!.disabled).toBe(true);

    [...el.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.trim() === 'Adicionar perfil')!
      .click();
    await fixture.whenStable();
    expect(linhas()).toHaveLength(2);

    remover()[1]!.click();
    await fixture.whenStable();
    expect(linhas()).toHaveLength(1);
  });
  for (const caso of [
    {
      tela: 'fornecedores',
      botao: 'Novo fornecedor',
      form: 'form-fornecedor',
      campo: 'forn-razao',
    },
    { tela: 'contratos', botao: 'Novo contrato', form: 'form-contrato', campo: 'contr-numero' },
  ] as const) {
    it(`D68: na tela ${caso.tela}, "${caso.botao}" fica no topo e abre o formulário acima da lista`, async () => {
      const { fixture, el } = await abrir(caso.tela);
      const rolar = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      expect(el.querySelector(`[data-testid="${caso.form}"]`)).toBeNull();
      const b = el.querySelector<HTMLButtonElement>('.cabeca button');
      expect(b?.textContent?.trim()).toBe(caso.botao);

      b!.click();
      await fixture.whenStable();
      const form = el.querySelector(`[data-testid="${caso.form}"]`)!;
      expect(form.closest('.card')!.classList).toContain('em-edicao');
      expect(el.querySelector('.cabeca button')).toBeNull();
      // O formulário vem antes da lista.
      const lista = el.querySelector(
        '[data-testid="tabela-fornecedores"], [data-testid="card-contrato"]',
      )!;
      expect(form.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(document.activeElement?.id).toBe(caso.campo);
      expect(rolar).toHaveBeenCalled();

      botao(el, 'Cancelar')!.click();
      await fixture.whenStable();
      expect(el.querySelector(`[data-testid="${caso.form}"]`)).toBeNull();
      expect(el.querySelector('.cabeca button')?.textContent?.trim()).toBe(caso.botao);
      rolar.mockRestore();
    });
  }

  it('D68: salvo o fornecedor, o formulário fecha e o aviso aparece', async () => {
    const { fixture, el } = await abrir('fornecedores');
    await abrirCadastro(el, fixture);
    digitar(el, '#forn-razao', 'Nova Empresa Ltda');
    digitar(el, '#forn-cnpj', '11.222.333/0001-81');
    el.querySelector<HTMLFormElement>('[data-testid="form-fornecedor"]')!.dispatchEvent(
      new Event('submit'),
    );
    http
      .expectOne((r) => r.method === 'POST' && r.url === '/api/fornecedores')
      .flush({ id: 'f3', razaoSocial: 'Nova Empresa Ltda', cnpj: '11222333000181', ativo: true });
    await fixture.whenStable();
    responderListas();
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="form-fornecedor"]')).toBeNull();
    expect(el.querySelector('[data-testid="aviso-fornecedor"]')?.textContent?.trim()).toBe(
      'Fornecedor Nova Empresa Ltda cadastrado.',
    );
  });
  /** D70: o cadastro novo fica destacado na lista, com a tela rolando até ele (como a OS, P13). */
  it('D70: salvo o fornecedor, a linha dele fica destacada e a tela rola até ela', async () => {
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    const { fixture, el } = await abrir('fornecedores');
    await abrirCadastro(el, fixture);
    digitar(el, '#forn-razao', 'Nova Empresa Ltda');
    digitar(el, '#forn-cnpj', '11.222.333/0001-81');
    el.querySelector<HTMLFormElement>('[data-testid="form-fornecedor"]')!.dispatchEvent(
      new Event('submit'),
    );
    const novo = {
      id: 'f3',
      razaoSocial: 'Nova Empresa Ltda',
      cnpj: '11222333000181',
      ativo: true,
    };
    http.expectOne((r) => r.method === 'POST' && r.url === '/api/fornecedores').flush(novo);
    await fixture.whenStable();
    responderListas([...FORNECEDORES, novo]);
    await fixture.whenStable();
    const linha = el.querySelector('[data-fornecedor="f3"]')!;
    expect(linha.classList).toContain('destaque');
    expect(el.querySelectorAll('tr.destaque')).toHaveLength(1);
    expect(rolar).toHaveBeenCalled();
  });

  it('D70: salvo o contrato, o cartão dele fica destacado e a tela rola até ele', async () => {
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    const { fixture, el } = await abrir();
    await preencherContrato(el, fixture);
    el.querySelector<HTMLFormElement>('[data-testid="form-contrato"]')!.dispatchEvent(
      new Event('submit'),
    );
    const novo = { ...CONTRATOS[0], id: 'c2', numero: 'CT-002/2026' };
    http.expectOne((r) => r.method === 'POST' && r.url === '/api/contratos').flush(novo);
    await fixture.whenStable();
    responderListas(FORNECEDORES, [...CONTRATOS, novo]);
    await fixture.whenStable();
    expect(el.querySelector('[data-contrato="c2"]')!.classList).toContain('destaque');
    expect(el.querySelectorAll('[data-testid="card-contrato"].destaque')).toHaveLength(1);
    expect(rolar).toHaveBeenCalled();
  });
});
