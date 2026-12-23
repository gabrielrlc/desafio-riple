import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CHAVE_SESSAO, Sessao } from '../../core/acesso/sessao.service';
import { SESSAO_GESTOR } from '../../core/acesso/testes';
import { Contrato, Pessoa, Unidade } from '../../core/api/cadastros.service';
import { OrdemServico } from '../../core/api/os.service';
import { Os } from './os';

const UNIDADES: Unidade[] = [
  { id: 'un1', nome: 'Gerência de Sistemas', sigla: 'GESIS' },
  { id: 'un2', nome: 'Coordenação de Dados', sigla: 'CODAD' },
];

const CONTRATOS: Contrato[] = [
  {
    id: 'c1',
    numero: 'CT-001/2026',
    objeto: 'Desenvolvimento',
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
        id: 'ic1',
        descricao: 'Analista pleno',
        quantidadeMinutos: 60_000,
        valorHora: '100.00',
        reservadoMinutos: 9_600,
        disponivelMinutos: 50_400,
      },
      {
        id: 'ic2',
        descricao: 'Analista de dados',
        quantidadeMinutos: 48_000,
        valorHora: '110.00',
        reservadoMinutos: 0,
        disponivelMinutos: 48_000,
      },
      {
        id: 'ic3',
        descricao: 'Arquiteto',
        quantidadeMinutos: 6_000,
        valorHora: '150.00',
        reservadoMinutos: 0,
        disponivelMinutos: 6_000,
      },
    ],
  },
  {
    id: 'c2',
    numero: 'CT-099/2025',
    objeto: 'Antigo',
    fornecedor: { id: 'f2', razaoSocial: 'Outra Empresa SA' },
    inicio: '2025-01-01',
    fim: '2025-12-31',
    percentualHoraExtra: null,
    percentualEfetivo: 150,
    ativo: false,
    capacidadeMinutos: 0,
    valorTotal: '0.00',
    itens: [],
  },
];

function pessoa(id: string, nome: string, extra: Partial<Pessoa> = {}): Pessoa {
  return {
    id,
    nome,
    email: `${id}@exemplo.dev`,
    cpf: '52998224725',
    perfis: ['ATE'],
    ativo: true,
    unidade: null,
    fornecedor: { id: 'f1', razaoSocial: 'Fornecedor Exemplo Ltda' },
    ...extra,
  };
}

const PESSOAS: Pessoa[] = [
  pessoa('p1', 'Ana Lima'),
  pessoa('p2', 'Bruno Reis'),
  pessoa('p3', 'Inativo Silva', { ativo: false }),
  pessoa('p4', 'Outra Firma', { fornecedor: { id: 'f2', razaoSocial: 'Outra Empresa SA' } }),
  pessoa('p5', 'Carla Mendes', {
    perfis: ['GESTOR'],
    fornecedor: null,
    unidade: UNIDADES[0]!,
  }),
];

function ordem(id: string, status: OrdemServico['status'], extra: Partial<OrdemServico> = {}) {
  const os: OrdemServico = {
    id,
    numero: `OS ${id}/2026`,
    descricao: 'Sustentação',
    processoSei: null,
    status,
    inicio: '2026-12-01',
    fim: '2026-12-31',
    unidade: UNIDADES[0]!,
    contrato: {
      id: 'c1',
      numero: 'CT-001/2026',
      fornecedor: { id: 'f1', razaoSocial: 'Fornecedor Exemplo Ltda' },
    },
    capacidadeMinutos: 9_600,
    consumidoMinutos: 8_070,
    saldoMinutos: 1_530,
    valorTotal: '16000.00',
    itens: [
      {
        id: 'io1',
        itemContratoId: 'ic1',
        descricao: 'Analista pleno',
        quantidadeMinutos: 9_600,
        valorHora: '100.00',
        consumidoMinutos: 8_070,
        saldoMinutos: 1_530,
        alocados: [{ id: 'p1', nome: 'Ana Lima' }],
      },
      {
        id: 'io2',
        itemContratoId: 'ic2',
        descricao: 'Analista de dados',
        quantidadeMinutos: 4_800,
        valorHora: '110.00',
        consumidoMinutos: 0,
        saldoMinutos: 4_800,
        alocados: [],
      },
    ],
    ...extra,
  };
  return os;
}

const ORDENS: OrdemServico[] = [
  ordem('0001', 'ATIVA'),
  ordem('0002', 'SUSPENSA'),
  ordem('0003', 'ENCERRADA'),
];

describe('Ordens de serviço', () => {
  let http: HttpTestingController;

  function entrarComo(sessao: Sessao) {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
  }

  beforeEach(() => {
    entrarComo(SESSAO_GESTOR);
    TestBed.configureTestingModule({
      imports: [Os],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  function responderListas(ordens = ORDENS) {
    http.expectOne('/api/os').flush(ordens);
    http.expectOne('/api/contratos').flush(CONTRATOS);
    http.expectOne('/api/unidades').flush(UNIDADES);
    http.expectOne('/api/pessoas').flush(PESSOAS);
  }

  const nomes = (linha: Element) =>
    [...linha.querySelectorAll('[data-alocado]')].map((s) =>
      s.textContent?.replace('Remover', '').trim(),
    );

  async function abrir(
    ordens = ORDENS,
  ): Promise<{ fixture: ComponentFixture<Os>; el: HTMLElement }> {
    const fixture = TestBed.createComponent(Os);
    await fixture.whenStable();
    responderListas(ordens);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  function digitar(el: HTMLElement, seletor: string, valor: string) {
    const campo = el.querySelector<HTMLInputElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  async function escolher(fixture: ComponentFixture<Os>, seletor: string, valor: string) {
    const campo = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function clicar(fixture: ComponentFixture<Os>, alvo: Element) {
    (alvo as HTMLElement).click();
    await fixture.whenStable();
  }

  async function abrirNova(fixture: ComponentFixture<Os>) {
    await clicar(
      fixture,
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="btn-nova-os"]')!,
    );
  }

  const resumo = (el: HTMLElement) =>
    el.querySelector('[data-testid="resumo-filtros-os"]')?.textContent?.trim();
  const numeros = (el: HTMLElement) =>
    [...el.querySelectorAll('[data-testid="card-os"]')].map((c) => c.getAttribute('data-os'));

  async function enviar(fixture: ComponentFixture<Os>) {
    (fixture.nativeElement as HTMLElement)
      .querySelector('[data-testid="form-os"]')!
      .dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  function cartao(el: HTMLElement, osId: string): HTMLElement {
    return el.querySelector<HTMLElement>(`[data-os="${osId}"]`)!;
  }

  function botoes(card: HTMLElement): string[] {
    return [...card.querySelectorAll('[data-testid="acoes-status"] button')].map(
      (b) => b.textContent?.trim() ?? '',
    );
  }

  async function preencherCabecalho(fixture: ComponentFixture<Os>) {
    const el = fixture.nativeElement as HTMLElement;
    digitar(el, '#os-numero', 'OS 0004/2026');
    digitar(el, '#os-descricao', 'Evolução do portal');
    digitar(el, '#os-inicio', '2026-12-01');
    digitar(el, '#os-fim', '2026-12-31');
    await escolher(fixture, '#os-contrato', 'c1');
  }

  it('enquanto a lista carrega, nem o botão nem o formulário de nova OS aparecem', async () => {
    const fixture = TestBed.createComponent(Os);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="btn-nova-os"]')).toBeNull();
    responderListas(ORDENS);
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="btn-nova-os"]')).not.toBeNull();
    expect(el.querySelector('#titulo-nova-os')).toBeNull();
  });

  it('P12: Nova ordem de serviço no topo abre o formulário destacado; Cancelar fecha', async () => {
    const { fixture, el } = await abrir();
    const botao = el.querySelector('[data-testid="btn-nova-os"]')!;
    expect(botao.closest('.cabeca')?.querySelector('h2')?.textContent?.trim()).toBe(
      'Ordens de serviço',
    );
    await abrirNova(fixture);
    const card = el.querySelector('#titulo-nova-os')!.closest('section')!;
    expect(card.classList).toContain('em-edicao');
    expect(el.querySelector('[data-testid="btn-nova-os"]')).toBeNull();
    // O formulário vem antes da lista, logo abaixo dos indicadores.
    const lista = el.querySelector('[data-testid="card-os"]')!;
    expect(card.compareDocumentPosition(lista) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await clicar(fixture, el.querySelector('[data-testid="btn-cancelar-os"]')!);
    expect(el.querySelector('#titulo-nova-os')).toBeNull();
    expect(el.querySelector('[data-testid="btn-nova-os"]')).not.toBeNull();
  });

  it('P11: busca por texto sem acento, situação e limpar filtros', async () => {
    const lista = [
      ...ORDENS,
      ordem('0004', 'ATIVA', { descricao: 'Evolução do Portal do Servidor' }),
    ];
    const { fixture, el } = await abrir(lista);
    expect(resumo(el)).toBe('4 de 4 ordem(ns) de serviço');
    expect(el.querySelector<HTMLButtonElement>('[data-testid="limpar-filtros-os"]')!.disabled).toBe(
      true,
    );
    digitar(el, '#fo-texto', 'evolucao portal');
    await fixture.whenStable();
    expect(numeros(el)).toEqual(['0004']);
    expect(resumo(el)).toBe('1 de 4 ordem(ns) de serviço');
    digitar(el, '#fo-texto', 'portal inexistente');
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="sem-resultado-os"]')?.textContent?.trim()).toBe(
      'Nenhuma ordem de serviço com estes filtros.',
    );
    digitar(el, '#fo-texto', '');
    await escolher(fixture, '#fo-status', 'SUSPENSA');
    expect(numeros(el)).toEqual(['0002']);
    // Os indicadores continuam somando todas as OS visíveis.
    expect(el.querySelector('.kpi b')?.textContent?.trim()).toBe('4');
    await clicar(fixture, el.querySelector('[data-testid="limpar-filtros-os"]')!);
    expect(numeros(el)).toEqual(['0001', '0002', '0003', '0004']);
    expect(el.querySelector<HTMLSelectElement>('#fo-status')!.value).toBe('');
  });

  it('P11: busca também pelo contrato e pelo fornecedor', async () => {
    const { fixture, el } = await abrir();
    digitar(el, '#fo-texto', 'fornecedor exemplo ct-001');
    await fixture.whenStable();
    expect(numeros(el)).toEqual(['0001', '0002', '0003']);
  });

  it('P11: o gestor não vê o filtro de unidade', async () => {
    const { el } = await abrir();
    expect(el.querySelector('#fo-unidade')).toBeNull();
  });

  it('P11: o administrador filtra por unidade', async () => {
    entrarComo({
      ...SESSAO_GESTOR,
      usuario: { ...SESSAO_GESTOR.usuario, perfis: ['ADMIN'], unidade: null },
    });
    const lista = [...ORDENS, ordem('0004', 'ATIVA', { unidade: UNIDADES[1]! })];
    const { fixture, el } = await abrir(lista);
    await escolher(fixture, '#fo-unidade', 'un2');
    expect(numeros(el)).toEqual(['0004']);
  });

  it('D55: indicadores de OS, horas reservadas, consumido e saldo', async () => {
    const { el } = await abrir();
    const kpis = [...el.querySelectorAll('.kpi')].map((k) =>
      [...k.children].map((c) => c.textContent?.replace(/\s+/g, ' ').trim()).join(' | '),
    );
    expect(kpis).toEqual([
      'Ordens de serviço | 3 | 1 ativa(s)',
      'Horas reservadas | 480h | somando todos os perfis',
      'Consumido | 403h30 | enviado e validado',
      'Saldo | 76h30 | 16% das horas',
    ]);
  });

  it('lista as OS com status, meta e o saldo de cada perfil formatado em horas', async () => {
    const { el } = await abrir();
    expect(el.querySelectorAll('[data-testid="card-os"]').length).toBe(3);

    const c = cartao(el, '0001');
    expect(c.querySelector('h3')?.textContent).toContain('OS 0001/2026');
    const badge = c.querySelector('[data-testid="status-os"]')!;
    expect(badge.textContent?.trim()).toBe('Ativa');
    expect(badge.classList).toContain('ok');
    expect(
      c.querySelector('[data-testid="meta-os"]')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe(
      'Fornecedor Exemplo Ltda · contrato CT-001/2026 · Gerência de Sistemas · 01/12/2026 a 31/12/2026',
    );

    const linhas = [...c.querySelectorAll('[data-testid="tabela-itens-os"] tbody tr')];
    const celulas = (tr: Element) =>
      [...tr.querySelectorAll('td')].map((td) => td.getAttribute('data-label'));
    expect(celulas(linhas[0]!)).toEqual([
      'Perfil profissional',
      'Profissionais',
      'Horas da OS',
      'Consumido',
      'Saldo',
    ]);
    const valores = (tr: Element) =>
      [2, 3].map((i) => tr.querySelectorAll('td')[i]!.textContent?.trim());
    expect(nomes(linhas[0]!)).toEqual(['Ana Lima']);
    expect(valores(linhas[0]!)).toEqual(['160h', '134h30']);
    expect(linhas[0]!.querySelector('[data-testid="saldo"]')?.textContent?.trim()).toBe('25h30');
    // 8.070 de 9.600 minutos = 84% consumido: barrinha em alerta.
    expect(linhas[0]!.querySelector('.bar i')?.classList).toContain('high');

    expect(linhas[1]!.querySelector('[data-testid="alocados"]')?.textContent?.trim()).toBe(
      'Nenhum profissional',
    );
    expect(linhas[1]!.querySelector('[data-testid="saldo"]')?.textContent?.trim()).toBe('80h');
    expect(linhas[1]!.querySelector('.bar i')?.classList).not.toContain('high');

    const suspensa = cartao(el, '0002').querySelector('[data-testid="status-os"]')!;
    expect(suspensa.textContent?.trim()).toBe('Suspensa');
    expect(suspensa.classList).toContain('warn');
  });

  it('mostra a lista vazia', async () => {
    const { el } = await abrir([]);
    expect(el.querySelector('[data-testid="lista-vazia"]')?.textContent?.trim()).toBe(
      'Nenhuma ordem de serviço ainda.',
    );
  });

  it('mostra o erro quando a lista não carrega', async () => {
    const fixture = TestBed.createComponent(Os);
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[data-testid="carregando"]'),
    ).not.toBeNull();
    http.expectOne('/api/contratos').flush(CONTRATOS);
    http.expectOne('/api/unidades').flush(UNIDADES);
    http.expectOne('/api/pessoas').flush(PESSOAS);
    http
      .expectOne('/api/os')
      .flush({ message: 'Falhou.' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="erro-lista"]')?.textContent?.trim()).toBe('Falhou.');
    expect(el.querySelector('[data-testid="lista-vazia"]')).toBeNull();
  });

  it('botões de status seguem as transições permitidas; encerrada não tem botões', async () => {
    const { el } = await abrir();
    expect(botoes(cartao(el, '0001'))).toEqual(['Suspender', 'Encerrar']);
    expect(botoes(cartao(el, '0002'))).toEqual(['Reativar', 'Encerrar']);
    expect(botoes(cartao(el, '0003'))).toEqual([]);
  });

  it('suspender chama o PATCH de status e atualiza o cartão', async () => {
    const { fixture, el } = await abrir();
    const botao = cartao(el, '0001').querySelector('[data-testid="acoes-status"] button')!;
    await clicar(fixture, botao);
    const req = http.expectOne('/api/os/0001/status');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'SUSPENSA' });
    req.flush(ordem('0001', 'SUSPENSA'));
    await fixture.whenStable();
    expect(botoes(cartao(el, '0001'))).toEqual(['Reativar', 'Encerrar']);
  });

  it('encerrar pede confirmação e não chama a API se o usuário desistir', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { fixture, el } = await abrir();
    const encerrar = cartao(el, '0002').querySelectorAll('[data-testid="acoes-status"] button')[1]!;
    await clicar(fixture, encerrar);
    expect(confirmar).toHaveBeenCalled();
    http.expectNone('/api/os/0002/status');

    confirmar.mockReturnValue(true);
    await clicar(fixture, encerrar);
    const req = http.expectOne('/api/os/0002/status');
    expect(req.request.body).toEqual({ status: 'ENCERRADA' });
    req.flush(ordem('0002', 'ENCERRADA'));
    await fixture.whenStable();
    expect(botoes(cartao(el, '0002'))).toEqual([]);
  });

  it('D39: OS suspensa ainda recebe alocação; encerrada não mostra o Alocar', async () => {
    const { el } = await abrir();
    expect(
      cartao(el, '0002').querySelectorAll('[data-testid="btn-alocar"]').length,
    ).toBeGreaterThan(0);
    expect(cartao(el, '0003').querySelectorAll('[data-testid="btn-alocar"]').length).toBe(0);
    expect(cartao(el, '0003').querySelectorAll('select').length).toBe(0);
  });

  it('alocar lista só os elegíveis e chama a rota de alocação do item', async () => {
    const { fixture, el } = await abrir();
    const c = cartao(el, '0001');
    // p1 já está no item io1; p3 inativo, p4 de outro fornecedor, p5 sem perfil Profissional.
    const opcoes = [...c.querySelectorAll<HTMLOptionElement>('#aloc-io1 option')].map(
      (o) => o.value,
    );
    expect(opcoes).toEqual(['', 'p2']);
    const opcoes2 = [...c.querySelectorAll<HTMLOptionElement>('#aloc-io2 option')].map(
      (o) => o.value,
    );
    expect(opcoes2).toEqual(['', 'p1', 'p2']);

    await escolher(fixture, '#aloc-io1', 'p2');
    await clicar(fixture, c.querySelector('[data-item="io1"] [data-testid="btn-alocar"]')!);
    const req = http.expectOne('/api/os/0001/itens/io1/alocacoes');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ pessoaId: 'p2' });
    const atualizada = ordem('0001', 'ATIVA');
    atualizada.itens[0]!.alocados.push({ id: 'p2', nome: 'Bruno Reis' });
    req.flush(atualizada, { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    const linha = cartao(el, '0001').querySelector('[data-item="io1"]')!;
    expect(nomes(linha)).toEqual(['Ana Lima', 'Bruno Reis']);
    // Sem elegível sobrando, o select some.
    expect(linha.querySelector('#aloc-io1')).toBeNull();
  });

  it('P4: Remover chama a rota de desalocar e some com o nome', async () => {
    const { fixture, el } = await abrir();
    const linha = () => cartao(el, '0001').querySelector('[data-item="io1"]')!;
    const botao = linha().querySelector<HTMLButtonElement>('[data-testid="btn-remover"]')!;
    expect(botao.getAttribute('aria-label')).toBe('Remover Ana Lima de Analista pleno');
    await clicar(fixture, botao);
    const req = http.expectOne('/api/os/0001/itens/io1/alocacoes/p1');
    expect(req.request.method).toBe('DELETE');
    const atualizada = ordem('0001', 'ATIVA');
    atualizada.itens[0]!.alocados = [];
    req.flush(atualizada);
    await fixture.whenStable();
    expect(linha().querySelector('[data-testid="alocados"]')?.textContent?.trim()).toBe(
      'Nenhum profissional',
    );
    expect(el.querySelector('[data-testid="aviso-os"]')?.textContent).toContain(
      'Ana Lima removido de OS 0001/2026 (Analista pleno).',
    );
  });

  it('P4: o bloqueio da API aparece no aviso do canto', async () => {
    const { fixture, el } = await abrir();
    await clicar(
      fixture,
      cartao(el, '0001').querySelector('[data-item="io1"] [data-testid="btn-remover"]')!,
    );
    http.expectOne('/api/os/0001/itens/io1/alocacoes/p1').flush(
      {
        message:
          'O profissional tem 1 apontamento(s) aguardando validação nesta OS. Valide ou recuse antes de desalocar.',
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="aviso-os"]')?.textContent).toContain(
      'Valide ou recuse antes de desalocar.',
    );
    expect(cartao(el, '0003').querySelectorAll('[data-testid="btn-remover"]').length).toBe(0);
  });

  it('formulário: com um só contrato ativo ele já vem escolhido, com a unidade do gestor e os perfis', async () => {
    const { fixture, el } = await abrir();
    await abrirNova(fixture);
    const contratos = [...el.querySelectorAll<HTMLOptionElement>('#os-contrato option')];
    expect(contratos.map((o) => o.textContent?.trim())).toEqual([
      'Escolha o contrato',
      'CT-001/2026 · Fornecedor Exemplo Ltda',
    ]);
    expect(el.querySelector<HTMLSelectElement>('#os-unidade')!.value).toBe('un1');
    expect(el.querySelector<HTMLSelectElement>('#os-contrato')!.value).toBe('c1');
    fixture.detectChanges();
    const linhas = [...el.querySelectorAll('[data-testid="tabela-perfis-contrato"] tbody tr')];
    expect(linhas.map((tr) => tr.querySelectorAll('td')[1]!.textContent?.trim())).toEqual([
      '840h',
      '800h',
      '100h',
    ]);
    expect(el.querySelector<HTMLInputElement>('#os-horas-ic1')!.value).toBe('0');
    const marcas = [...linhas[0]!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    expect(marcas.map((m) => m.dataset['pessoa'])).toEqual(['p1', 'p2']);
  });

  it('envia horas em minutos, só os perfis com horas e os profissionais marcados', async () => {
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    const { fixture, el } = await abrir();
    await abrirNova(fixture);
    await preencherCabecalho(fixture);
    digitar(el, '#os-sei', '  00000.000001/2026-01 ');
    digitar(el, '#os-horas-ic1', '160');
    digitar(el, '#os-horas-ic3', '20');
    await clicar(fixture, el.querySelector('[data-item-contrato="ic1"] input[data-pessoa="p1"]')!);
    await clicar(fixture, el.querySelector('[data-item-contrato="ic1"] input[data-pessoa="p2"]')!);
    await enviar(fixture);

    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/os');
    expect(req.request.body).toEqual({
      numero: 'OS 0004/2026',
      descricao: 'Evolução do portal',
      processoSei: '00000.000001/2026-01',
      contratoId: 'c1',
      unidadeId: 'un1',
      inicio: '2026-12-01',
      fim: '2026-12-31',
      itens: [
        { itemContratoId: 'ic1', quantidadeMinutos: 9_600, pessoaIds: ['p1', 'p2'] },
        { itemContratoId: 'ic3', quantidadeMinutos: 1_200 },
      ],
    });
    req.flush(ordem('0004', 'ATIVA'), { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    // Recarrega a lista e os contratos (o disponível muda).
    http.expectOne('/api/os').flush([...ORDENS, ordem('0004', 'ATIVA')]);
    http.expectOne('/api/contratos').flush(CONTRATOS);
    await fixture.whenStable();

    const aviso = el.querySelector('[data-testid="aviso-os-form"]')!;
    expect(aviso.textContent?.trim()).toBe('OS 0004/2026 aberta. Ela está destacada na lista.');
    expect(aviso.classList).toContain('ok');
    expect(el.querySelectorAll('[data-testid="card-os"]').length).toBe(4);
    // P13: o formulário fecha e a OS nova fica destacada, com a tela rolando até ela.
    expect(el.querySelector('#titulo-nova-os')).toBeNull();
    expect(cartao(el, '0004').classList).toContain('destaque');
    expect(rolar).toHaveBeenCalled();
    // Abrindo de novo, o formulário vem limpo, com o contrato único escolhido.
    await abrirNova(fixture);
    expect(el.querySelector<HTMLInputElement>('#os-numero')!.value).toBe('');
    expect(el.querySelector<HTMLSelectElement>('#os-unidade')!.value).toBe('un1');
    expect(el.querySelector<HTMLSelectElement>('#os-contrato')!.value).toBe('c1');
    expect(el.querySelector<HTMLInputElement>('#os-horas-ic1')!.value).toBe('0');
  });

  it('profissional marcado em perfil sem horas dá erro e não chama a API', async () => {
    const { fixture, el } = await abrir();
    await abrirNova(fixture);
    await preencherCabecalho(fixture);
    digitar(el, '#os-horas-ic1', '10');
    await clicar(fixture, el.querySelector('[data-item-contrato="ic2"] input[data-pessoa="p2"]')!);
    await enviar(fixture);
    http.expectNone('/api/os');
    expect(el.querySelector('[data-testid="aviso-os-form"]')?.textContent?.trim()).toBe(
      'Informe as horas de "Analista de dados" para alocar profissionais.',
    );
  });

  it('sem horas em nenhum perfil não envia', async () => {
    const { fixture, el } = await abrir();
    await abrirNova(fixture);
    await preencherCabecalho(fixture);
    await enviar(fixture);
    http.expectNone('/api/os');
    expect(el.querySelector('[data-testid="aviso-os-form"]')?.textContent?.trim()).toBe(
      'Informe as horas de pelo menos um perfil.',
    );
  });

  it('mostra a mensagem de erro da API', async () => {
    const { fixture, el } = await abrir();
    await abrirNova(fixture);
    await preencherCabecalho(fixture);
    digitar(el, '#os-horas-ic3', '200');
    await enviar(fixture);
    http
      .expectOne((r) => r.method === 'POST' && r.url === '/api/os')
      .flush(
        { message: 'O contrato não tem horas disponíveis suficientes para "Arquiteto".' },
        { status: 400, statusText: 'Bad Request' },
      );
    await fixture.whenStable();
    const aviso = el.querySelector('[data-testid="aviso-os-form"]')!;
    expect(aviso.textContent?.trim()).toBe(
      'O contrato não tem horas disponíveis suficientes para "Arquiteto".',
    );
    expect(aviso.classList).toContain('err');
  });
});
