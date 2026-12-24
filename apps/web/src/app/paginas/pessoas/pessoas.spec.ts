import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Fornecedor, Pessoa, Unidade } from '../../core/api/cadastros.service';
import { CHAVE_SESSAO } from '../../core/acesso/sessao.service';
import { Pessoas } from './pessoas';

const UNIDADES: Unidade[] = [{ id: 'un1', nome: 'Gerência de Sistemas', sigla: 'GESIS' }];
const FORNECEDORES: Fornecedor[] = [
  { id: 'f1', razaoSocial: 'Fornecedor Exemplo Ltda', cnpj: '11222333000181', ativo: true },
  { id: 'f2', razaoSocial: 'Empresa Inativa SA', cnpj: '11444777000161', ativo: false },
];
const PESSOAS: Pessoa[] = [
  {
    id: 'p1',
    nome: 'Carla Mendes',
    email: 'gestor@exemplo.dev',
    cpf: '52998224725',
    perfis: ['GESTOR', 'ADMIN'],
    ativo: true,
    unidade: UNIDADES[0]!,
    fornecedor: null,
  },
  {
    id: 'p2',
    nome: 'Paulo Souza',
    email: 'ate@exemplo.dev',
    cpf: '11144477735',
    perfis: ['ATE'],
    ativo: false,
    unidade: null,
    fornecedor: { id: 'f1', razaoSocial: 'Fornecedor Exemplo Ltda' },
  },
];

describe('Pessoas', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    // Carla (p1) é a administradora logada.
    localStorage.setItem(
      CHAVE_SESSAO,
      JSON.stringify({
        token: 't',
        usuario: {
          id: 'p1',
          nome: 'Carla Mendes',
          email: 'gestor@exemplo.dev',
          perfis: ['GESTOR', 'ADMIN'],
          unidade: UNIDADES[0],
          fornecedor: null,
        },
      }),
    );
    TestBed.configureTestingModule({
      imports: [Pessoas],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  function responderListas() {
    http.expectOne('/api/pessoas').flush(PESSOAS);
    http.expectOne('/api/unidades').flush(UNIDADES);
    http.expectOne('/api/fornecedores').flush(FORNECEDORES);
  }

  async function abrir(): Promise<{ fixture: ComponentFixture<Pessoas>; el: HTMLElement }> {
    const fixture = TestBed.createComponent(Pessoas);
    await fixture.whenStable();
    responderListas();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  async function clicar(fixture: ComponentFixture<Pessoas>, seletor: string, indice = 0) {
    (fixture.nativeElement as HTMLElement)
      .querySelectorAll<HTMLButtonElement>(seletor)
      [indice]!.click();
    await fixture.whenStable();
  }

  /** C1: o formulário abre pelo botão Nova pessoa do topo. */
  async function abrirComForm() {
    const aberto = await abrir();
    await clicar(aberto.fixture, '[data-testid="btn-nova-pessoa"]');
    return aberto;
  }

  function digitar(el: HTMLElement, seletor: string, valor: string) {
    const campo = el.querySelector<HTMLInputElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  function escolher(el: HTMLElement, seletor: string, valor: string) {
    const campo = el.querySelector<HTMLSelectElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
  }

  async function marcar(fixture: ComponentFixture<Pessoas>, perfil: string) {
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLInputElement>(`input[data-perfil="${perfil}"]`)!
      .click();
    await fixture.whenStable();
  }

  function preencherBasico(el: HTMLElement) {
    digitar(el, '#pes-nome', 'Ana Lima');
    digitar(el, '#pes-email', 'ana@exemplo.dev');
    digitar(el, '#pes-cpf', '529.982.247-25');
    digitar(el, '#pes-senha', 'segredo1');
  }

  async function enviar(fixture: ComponentFixture<Pessoas>) {
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('lista as pessoas com rótulos dos perfis, unidade ou fornecedor e situação', async () => {
    const { el } = await abrir();
    const linhas = [...el.querySelectorAll('[data-testid="tabela-pessoas"] tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')].map((td) => td.textContent?.trim()),
    );
    expect(linhas.map((l) => [l[0], l[1], l[3], l[4]])).toEqual([
      ['Carla Mendes', 'gestor@exemplo.dev', 'Gerência de Sistemas', 'Ativa'],
      ['Paulo Souza', 'ate@exemplo.dev', 'Fornecedor Exemplo Ltda', 'Inativa'],
    ]);
    // D55: cada perfil numa etiqueta; Profissional sem cor, gestão em azul.
    const chips = [...el.querySelectorAll('[data-testid="tabela-pessoas"] tbody tr')].map((tr) =>
      [...tr.querySelectorAll('.chip')].map((c) => `${c.textContent?.trim()}:${c.className}`),
    );
    expect(chips).toEqual([
      ['Gestor:chip banco', 'Administrador:chip banco'],
      ['Profissional:chip nada'],
    ]);
  });

  it('D55, C1: indicadores por perfil, com as inativas', async () => {
    const { el } = await abrir();
    const kpis = [...el.querySelectorAll('.kpi')].map((k) =>
      [...k.children].map((c) => c.textContent?.replace(/\s+/g, ' ').trim()).join(' | '),
    );
    expect(kpis).toEqual([
      'Pessoas | 2 | 1 ativas, 1 inativa(s)',
      'Profissionais | 1 | 1 inativo(s)',
      'Gestores | 1 | das unidades',
      'Administradores | 1 | acesso a todas as telas de gestão',
    ]);
  });

  it('unidade só aparece e só é obrigatória com Gestor marcado', async () => {
    const { fixture, el } = await abrirComForm();
    expect(el.querySelector('#pes-unidade')).toBeNull();
    expect(el.querySelector('#pes-fornecedor')).toBeNull();

    preencherBasico(el);
    await marcar(fixture, 'GESTOR');
    expect(el.querySelector('#pes-unidade')).not.toBeNull();

    await enviar(fixture);
    http.expectNone('/api/pessoas');
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'Gestor precisa de unidade.',
    );

    // Desmarcando Gestor (só Administrador), a unidade deixa de ser exigida.
    await marcar(fixture, 'GESTOR');
    await marcar(fixture, 'ADMIN');
    expect(el.querySelector('#pes-unidade')).toBeNull();
    await enviar(fixture);
    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/pessoas');
    expect(req.request.body).toEqual({
      nome: 'Ana Lima',
      email: 'ana@exemplo.dev',
      cpf: '529.982.247-25',
      senha: 'segredo1',
      perfis: ['ADMIN'],
    });
    req.flush({ message: 'CPF inválido.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'CPF inválido.',
    );
  });

  it('Profissional exige fornecedor e só lista os ativos', async () => {
    const { fixture, el } = await abrirComForm();
    preencherBasico(el);
    await marcar(fixture, 'ATE');
    const opcoes = [...el.querySelectorAll<HTMLOptionElement>('#pes-fornecedor option')];
    expect(opcoes.map((o) => o.value)).toEqual(['', 'f1']);

    await enviar(fixture);
    http.expectNone('/api/pessoas');
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'Profissional precisa de fornecedor.',
    );
  });

  it('envia Gestor e Profissional com unidade e fornecedor; depois recarrega e limpa', async () => {
    const { fixture, el } = await abrirComForm();
    preencherBasico(el);
    await marcar(fixture, 'GESTOR');
    await marcar(fixture, 'ATE');
    escolher(el, '#pes-unidade', 'un1');
    escolher(el, '#pes-fornecedor', 'f1');
    await enviar(fixture);

    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/pessoas');
    expect(req.request.body).toEqual({
      nome: 'Ana Lima',
      email: 'ana@exemplo.dev',
      cpf: '529.982.247-25',
      senha: 'segredo1',
      perfis: ['GESTOR', 'ATE'],
      unidadeId: 'un1',
      fornecedorId: 'f1',
    });
    req.flush(
      { ...PESSOAS[0], id: 'p3', nome: 'Ana Lima' },
      { status: 201, statusText: 'Created' },
    );
    await fixture.whenStable();
    responderListas();
    await fixture.whenStable();

    const aviso = el.querySelector('[data-testid="aviso-pessoa"]')!;
    expect(aviso.textContent?.trim()).toBe('Pessoa Ana Lima cadastrada.');
    expect(aviso.classList).toContain('ok');
    // C1: depois de salvar, o formulário fecha e o botão do topo volta.
    expect(el.querySelector('[data-testid="form-pessoa"]')).toBeNull();
    expect(el.querySelector('[data-testid="btn-nova-pessoa"]')).not.toBeNull();
  });

  it('sem perfil não envia', async () => {
    const { fixture, el } = await abrirComForm();
    preencherBasico(el);
    await enviar(fixture);
    http.expectNone('/api/pessoas');
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'Escolha pelo menos um perfil.',
    );
  });

  it('C1: o formulário só abre pelo botão do topo e Cancelar fecha', async () => {
    const { fixture, el } = await abrir();
    expect(el.querySelector('[data-testid="form-pessoa"]')).toBeNull();
    await clicar(fixture, '[data-testid="btn-nova-pessoa"]');
    expect(el.querySelector('.em-edicao h3')?.textContent?.trim()).toBe('Nova pessoa');
    expect(el.querySelector('[data-testid="btn-nova-pessoa"]')).toBeNull();
    await clicar(fixture, '[data-testid="btn-cancelar-pessoa"]');
    expect(el.querySelector('[data-testid="form-pessoa"]')).toBeNull();
  });

  it('C1: editar traz os dados, esconde CPF e senha e envia sem eles', async () => {
    const { fixture, el } = await abrir();
    await clicar(fixture, '[data-testid="btn-editar-pessoa"]', 1);
    expect(el.querySelector('.em-edicao h3')?.textContent?.trim()).toBe('Editar Paulo Souza');
    expect(el.querySelector('[data-testid="meta-edicao"]')?.textContent?.trim()).toBe(
      'O CPF não muda.',
    );
    expect(el.querySelector('#pes-cpf')).toBeNull();
    expect(el.querySelector('#pes-senha')).toBeNull();
    expect(el.querySelector<HTMLInputElement>('#pes-nome')!.value).toBe('Paulo Souza');
    expect(el.querySelector<HTMLSelectElement>('#pes-fornecedor')!.value).toBe('f1');

    digitar(el, '#pes-nome', 'Paulo Souza Lima');
    await enviar(fixture);
    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/pessoas/p2');
    expect(req.request.body).toEqual({
      nome: 'Paulo Souza Lima',
      email: 'ate@exemplo.dev',
      perfis: ['ATE'],
      fornecedorId: 'f1',
    });
    req.flush({ ...PESSOAS[1], nome: 'Paulo Souza Lima' });
    await fixture.whenStable();
    responderListas();
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'Dados de Paulo Souza Lima salvos.',
    );
    expect(el.querySelector('[data-testid="form-pessoa"]')).toBeNull();
  });

  it('AC-04: quem edita a si mesmo não muda os perfis nem se inativa', async () => {
    const { fixture, el } = await abrir();
    const linhaCarla = el.querySelectorAll('[data-testid="tabela-pessoas"] tbody tr')[0]!;
    expect(linhaCarla.querySelector('[data-testid="btn-inativar-pessoa"]')).toBeNull();
    expect(linhaCarla.querySelector('[data-testid="btn-reativar-pessoa"]')).toBeNull();

    await clicar(fixture, '[data-testid="btn-editar-pessoa"]', 0);
    expect(el.querySelector('[data-testid="meta-edicao"]')?.textContent?.trim()).toBe(
      'O CPF não muda. Você não altera o seu próprio perfil: peça a outro administrador.',
    );
    const perfis = [...el.querySelectorAll<HTMLInputElement>('input[data-perfil]')];
    expect(perfis.every((c) => c.disabled)).toBe(true);
    await enviar(fixture);
    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/pessoas/p1');
    expect(req.request.body.perfis).toEqual(['ADMIN', 'GESTOR']);
    req.flush(PESSOAS[0]);
    await fixture.whenStable();
    responderListas();
    await fixture.whenStable();
  });

  it('C1: inativar pede confirmação; reativar não', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { fixture, el } = await abrir();
    // Paulo está inativo: só Reativar, sem confirmação.
    await clicar(fixture, '[data-testid="btn-reativar-pessoa"]');
    const reativar = http.expectOne(
      (r) => r.method === 'PATCH' && r.url === '/api/pessoas/p2/situacao',
    );
    expect(reativar.request.body).toEqual({ ativo: true });
    expect(confirmar).not.toHaveBeenCalled();
    reativar.flush({ ...PESSOAS[1], ativo: true });
    await fixture.whenStable();
    http.expectOne('/api/pessoas').flush(PESSOAS.map((p) => ({ ...p, ativo: true })));
    http.expectOne('/api/unidades').flush(UNIDADES);
    http.expectOne('/api/fornecedores').flush(FORNECEDORES);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'Paulo Souza reativada.',
    );

    // Recusar a confirmação não envia nada.
    await clicar(fixture, '[data-testid="btn-inativar-pessoa"]');
    expect(confirmar).toHaveBeenCalledTimes(1);
    http.expectNone((r) => r.method === 'PATCH');

    confirmar.mockReturnValue(true);
    await clicar(fixture, '[data-testid="btn-inativar-pessoa"]');
    const inativar = http.expectOne((r) => r.method === 'PATCH');
    expect(inativar.request.body).toEqual({ ativo: false });
    inativar.flush({ ...PESSOAS[1], ativo: false });
    await fixture.whenStable();
    responderListas();
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'Paulo Souza inativada. O histórico continua no sistema.',
    );
  });

  it('#30: dois cliques seguidos em Reativar geram um único pedido', async () => {
    const { fixture } = await abrir();
    await clicar(fixture, '[data-testid="btn-reativar-pessoa"]');
    await clicar(fixture, '[data-testid="btn-reativar-pessoa"]');
    const pedidos = http.match((r) => r.method === 'PATCH');
    expect(pedidos.length).toBe(1);
    pedidos[0]!.flush({ ...PESSOAS[1], ativo: true });
    await fixture.whenStable();
    responderListas();
    await fixture.whenStable();
  });
  it('D70: cadastrada a pessoa, a linha dela fica destacada e a tela rola até ela', async () => {
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    const { fixture, el } = await abrirComForm();
    preencherBasico(el);
    await marcar(fixture, 'GESTOR');
    escolher(el, '#pes-unidade', 'un1');
    await enviar(fixture);
    const nova = { ...PESSOAS[0], id: 'p3', nome: 'Ana Lima' };
    http.expectOne((r) => r.method === 'POST' && r.url === '/api/pessoas').flush(nova);
    await fixture.whenStable();
    http.expectOne('/api/pessoas').flush([...PESSOAS, nova]);
    http.expectOne('/api/unidades').flush(UNIDADES);
    http.expectOne('/api/fornecedores').flush(FORNECEDORES);
    await fixture.whenStable();
    expect(el.querySelector('[data-pessoa="p3"]')!.classList).toContain('destaque');
    expect(el.querySelectorAll('tr.destaque')).toHaveLength(1);
    expect(rolar).toHaveBeenCalled();
  });
});
