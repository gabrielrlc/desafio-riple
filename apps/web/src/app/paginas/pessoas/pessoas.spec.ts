import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Fornecedor, Pessoa, Unidade } from '../../core/api/cadastros.service';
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
    TestBed.configureTestingModule({
      imports: [Pessoas],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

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

  it('D55: indicadores por perfil', async () => {
    const { el } = await abrir();
    const kpis = [...el.querySelectorAll('.kpi')].map((k) =>
      [...k.children].map((c) => c.textContent?.replace(/\s+/g, ' ').trim()).join(' | '),
    );
    expect(kpis).toEqual([
      'Pessoas | 2 | 1 ativa(s)',
      'Profissionais | 1 | dos fornecedores',
      'Gestores | 1 | das unidades',
      'Administradores | 1 | acesso a todas as telas de gestão',
    ]);
  });

  it('unidade só aparece e só é obrigatória com Gestor marcado', async () => {
    const { fixture, el } = await abrir();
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
    const { fixture, el } = await abrir();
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
    const { fixture, el } = await abrir();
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
    expect(el.querySelector<HTMLInputElement>('#pes-nome')!.value).toBe('');
    expect(el.querySelector('#pes-unidade')).toBeNull();
  });

  it('sem perfil não envia', async () => {
    const { fixture, el } = await abrir();
    preencherBasico(el);
    await enviar(fixture);
    http.expectNone('/api/pessoas');
    expect(el.querySelector('[data-testid="aviso-pessoa"]')?.textContent?.trim()).toBe(
      'Escolha pelo menos um perfil.',
    );
  });
});
