import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Apontamento, OpcaoApontamento } from '../../core/api/apontamento.service';
import { hojeEmSaoPaulo } from '../../core/apontamento/calculo';
import { Meus } from '../meus/meus';
import { Apontar } from './apontar';

const OPCOES: OpcaoApontamento[] = [
  {
    itemOsId: 'io1',
    os: { id: 'os1', numero: 'OS 0001/2026' },
    perfil: 'Analista de sistemas pleno',
    inicio: '2026-12-01',
    fim: '2026-12-31',
    percentualExtra: 150,
    saldoMinutos: 1_530,
  },
  {
    itemOsId: 'io2',
    os: { id: 'os1', numero: 'OS 0001/2026' },
    perfil: 'Analista de dados',
    inicio: '2026-12-01',
    fim: '2026-12-31',
    percentualExtra: 120,
    saldoMinutos: 4_800,
  },
];

function apontamento(id: string, extra: Partial<Apontamento> = {}): Apontamento {
  return {
    id,
    data: '2026-12-10',
    itemOsId: 'io2',
    os: { id: 'os1', numero: 'OS 0001/2026' },
    perfil: 'Analista de dados',
    entrada: '09:00',
    saida: '18:30',
    descricao: 'Ajustes no relatório mensal',
    status: 'ENVIADO',
    motivoRejeicao: null,
    minutosAlmoco: 60,
    minutosTrabalhados: 510,
    minutosRegulares: 480,
    minutosBanco: 30,
    minutosExtra: 0,
    minutosFaturaveis: null,
    ...extra,
  };
}

const DEVOLVIDO = apontamento('a1', {
  status: 'REJEITADO',
  motivoRejeicao: 'Horário não confere com a catraca.',
});

describe('Registrar horas', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'apontar', component: Apontar },
          { path: 'meus', component: Meus },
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
  const estavel = () => harness.fixture.whenStable();
  const texto = (seletor: string) => el().querySelector(seletor)?.textContent?.trim();

  async function abrir(url = '/apontar', opcoes = OPCOES, lista?: Apontamento[]) {
    await harness.navigateByUrl(url);
    http.expectOne('/api/apontamentos/opcoes').flush(opcoes);
    if (lista) http.expectOne('/api/apontamentos').flush(lista);
    await estavel();
  }

  async function digitar(seletor: string, valor: string) {
    const campo = el().querySelector<HTMLInputElement | HTMLTextAreaElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await estavel();
  }

  async function escolher(seletor: string, valor: string) {
    const campo = el().querySelector<HTMLSelectElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    await estavel();
  }

  async function enviar() {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await estavel();
  }

  function quadro() {
    return ['intervalo', 'trabalhadas', 'regulares', 'banco', 'extra', 'percentual'].map((q) =>
      texto(`[data-testid="q-${q}"]`),
    );
  }

  it('abre com hoje, a primeira OS, 08:00 às 17:00 e o quadro calculado', async () => {
    await abrir();
    expect(texto('h2')).toBe('Registrar horas');
    expect(texto('[data-testid="subtitulo"]')).toBe(
      'Registre o dia trabalhado. As horas seguem para validação da gestão.',
    );
    const data = el().querySelector<HTMLInputElement>('#apt-data')!;
    expect(data.type).toBe('date');
    expect(data.value).toBe(hojeEmSaoPaulo());
    expect(data.max).toBe(hojeEmSaoPaulo());
    expect(el().querySelector<HTMLSelectElement>('#apt-os')!.value).toBe('io1');
    expect([...el().querySelectorAll('#apt-os option')].map((o) => o.textContent?.trim())).toEqual([
      'OS 0001/2026 · Analista de sistemas pleno',
      'OS 0001/2026 · Analista de dados',
    ]);
    expect(el().querySelector<HTMLInputElement>('#apt-entrada')!.value).toBe('08:00');
    expect(el().querySelector<HTMLInputElement>('#apt-saida')!.value).toBe('17:00');
    expect(quadro()).toEqual(['1h', '8h', '8h', '0h', '0h', '150%']);
    expect(texto('[data-testid="btn-enviar"]')).toBe('Enviar');
    expect(el().querySelector('[data-testid="btn-cancelar"]')).toBeNull();

    // Cada campo tem o rótulo ligado.
    for (const id of ['apt-data', 'apt-os', 'apt-entrada', 'apt-saida', 'apt-descricao']) {
      expect(el().querySelector(`label[for="${id}"]`)).not.toBeNull();
    }

    const linhas = [...el().querySelectorAll('[data-testid="tabela-saldo"] tbody tr')];
    expect(
      linhas.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent?.trim())),
    ).toEqual([
      ['OS 0001/2026', 'Analista de sistemas pleno', '25h30'],
      ['OS 0001/2026', 'Analista de dados', '80h'],
    ]);
    expect(
      [...linhas[0]!.querySelectorAll('td')].map((td) => td.getAttribute('data-label')),
    ).toEqual(['Ordem de serviço', 'Perfil', 'Saldo']);
  });

  it('o quadro muda ao digitar: 07:00 às 20:00 dá 12h = 8h + 2h banco + 2h extra', async () => {
    await abrir();
    await digitar('#apt-entrada', '07:00');
    await digitar('#apt-saida', '20:00');
    expect(quadro()).toEqual(['1h', '12h', '8h', '2h', '2h', '150%']);

    await escolher('#apt-os', 'io2');
    expect(texto('[data-testid="q-percentual"]')).toBe('120%');

    await digitar('#apt-saida', '07:00');
    expect(texto('[data-testid="quadro-erro"]')).toBe('A saída precisa ser depois da entrada.');
    expect(el().querySelector('[data-testid="q-trabalhadas"]')).toBeNull();
  });

  it('envia o corpo certo, avisa e recarrega o saldo', async () => {
    await abrir();
    await digitar('#apt-data', '2026-12-04');
    await escolher('#apt-os', 'io2');
    await digitar('#apt-entrada', '07:00');
    await digitar('#apt-saida', '20:00');
    await digitar('#apt-descricao', '  Implantação do módulo de horas  ');
    await enviar();

    const req = http.expectOne('/api/apontamentos');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      itemOsId: 'io2',
      data: '2026-12-04',
      entrada: '07:00',
      saida: '20:00',
      descricao: 'Implantação do módulo de horas',
    });
    req.flush(apontamento('novo'), { status: 201, statusText: 'Created' });
    await estavel();

    const saldos = OPCOES.map((o) => ({ ...o }));
    saldos[1]!.saldoMinutos = 4_000;
    http.expectOne('/api/apontamentos/opcoes').flush(saldos);
    await estavel();

    const aviso = el().querySelector('[data-testid="aviso-apontar"]')!;
    expect(aviso.textContent?.trim()).toBe('Horas enviadas para validação.');
    expect(aviso.classList).toContain('ok');
    expect(el().querySelector<HTMLTextAreaElement>('#apt-descricao')!.value).toBe('');
    expect(el().querySelector<HTMLInputElement>('#apt-saida')!.value).toBe('17:00');
    const ultimo = el().querySelectorAll('[data-testid="tabela-saldo"] tbody tr')[1]!;
    expect(ultimo.querySelectorAll('td')[2]!.textContent?.trim()).toBe('66h40');
  });

  it('mostra o erro da API em vermelho e mantém o que foi digitado', async () => {
    await abrir();
    await digitar('#apt-descricao', 'curto');
    await enviar();
    http
      .expectOne('/api/apontamentos')
      .flush(
        { message: 'Descreva as atividades com pelo menos 10 caracteres.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await estavel();
    const aviso = el().querySelector('[data-testid="aviso-apontar"]')!;
    expect(aviso.textContent?.trim()).toBe('Descreva as atividades com pelo menos 10 caracteres.');
    expect(aviso.classList).toContain('err');
    expect(el().querySelector<HTMLTextAreaElement>('#apt-descricao')!.value).toBe('curto');
  });

  it('sem alocação em OS ativa, mostra só o aviso', async () => {
    await abrir('/apontar', []);
    expect(texto('h2')).toBe('Registrar horas');
    const msg = el().querySelector('[data-testid="sem-opcoes"]')!;
    expect(msg.textContent?.trim()).toBe(
      'Você ainda não está alocado em nenhuma ordem de serviço ativa.',
    );
    expect(msg.classList).toContain('info');
    expect(el().querySelector('form')).toBeNull();
    expect(el().querySelector('[data-testid="tabela-saldo"]')).toBeNull();
  });

  it('D10: corrige o devolvido com PUT, mostra o motivo e volta para Meus apontamentos com aviso', async () => {
    await abrir('/apontar?corrigir=a1', OPCOES, [apontamento('a2'), DEVOLVIDO]);
    expect(texto('h2')).toBe('Corrigir apontamento');
    expect(texto('[data-testid="subtitulo"]')?.replace(/\s+/g, ' ')).toBe(
      'Devolvido pela gestão: Horário não confere com a catraca.',
    );
    expect(el().querySelector('[data-testid="subtitulo"] b')?.textContent).toBe(
      'Horário não confere com a catraca.',
    );
    expect(el().querySelector<HTMLInputElement>('#apt-data')!.value).toBe('2026-12-10');
    expect(el().querySelector<HTMLSelectElement>('#apt-os')!.value).toBe('io2');
    expect(el().querySelector<HTMLInputElement>('#apt-entrada')!.value).toBe('09:00');
    expect(el().querySelector<HTMLInputElement>('#apt-saida')!.value).toBe('18:30');
    expect(el().querySelector<HTMLTextAreaElement>('#apt-descricao')!.value).toBe(
      'Ajustes no relatório mensal',
    );
    expect(quadro()).toEqual(['1h', '8h30', '8h', '0h30', '0h', '120%']);
    expect(texto('[data-testid="btn-enviar"]')).toBe('Reenviar');
    expect(texto('[data-testid="btn-cancelar"]')).toBe('Cancelar');

    await digitar('#apt-saida', '18:00');
    await enviar();
    const req = http.expectOne('/api/apontamentos/a1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      itemOsId: 'io2',
      data: '2026-12-10',
      entrada: '09:00',
      saida: '18:00',
      descricao: 'Ajustes no relatório mensal',
    });
    req.flush(apontamento('a1', { saida: '18:00' }));
    await estavel();

    expect(TestBed.inject(Router).url).toBe('/meus');
    http.expectOne('/api/apontamentos').flush([apontamento('a1', { saida: '18:00' })]);
    await estavel();
    const aviso = el().querySelector('[data-testid="aviso-meus"]')!;
    expect(aviso.textContent?.trim()).toBe('Apontamento corrigido e reenviado.');
    expect(aviso.classList).toContain('ok');
  });

  it('D10: erro no reenvio fica na tela de correção', async () => {
    await abrir('/apontar?corrigir=a1', OPCOES, [DEVOLVIDO]);
    await enviar();
    http
      .expectOne('/api/apontamentos/a1')
      .flush(
        { message: 'Esta data pertence a um período já fechado.' },
        { status: 400, statusText: 'Bad Request' },
      );
    await estavel();
    expect(TestBed.inject(Router).url).toBe('/apontar?corrigir=a1');
    expect(texto('[data-testid="aviso-apontar"]')).toBe(
      'Esta data pertence a um período já fechado.',
    );
  });

  it('Cancelar volta para Meus apontamentos sem gravar', async () => {
    await abrir('/apontar?corrigir=a1', OPCOES, [DEVOLVIDO]);
    (el().querySelector('[data-testid="btn-cancelar"]') as HTMLElement).click();
    await estavel();
    expect(TestBed.inject(Router).url).toBe('/meus');
    http.expectOne('/api/apontamentos').flush([]);
    await estavel();
    expect(el().querySelector('[data-testid="aviso-meus"]')).toBeNull();
  });

  it('corrigir um apontamento que não está devolvido abre o registro normal com o aviso', async () => {
    await abrir('/apontar?corrigir=a2', OPCOES, [apontamento('a2'), DEVOLVIDO]);
    expect(texto('h2')).toBe('Registrar horas');
    expect(texto('[data-testid="aviso-apontar"]')).toBe(
      'Só o apontamento devolvido pela gestão pode ser corrigido.',
    );
    expect(el().querySelector<HTMLTextAreaElement>('#apt-descricao')!.value).toBe('');
  });
});
