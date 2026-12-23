import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { SessaoService } from '../../core/acesso/sessao.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import {
  ApontamentoParaValidar,
  ListaValidacao,
  OpcaoAjuste,
  ValidacaoService,
} from '../../core/api/validacao.service';
import { Periodo, PeriodosService } from '../../core/api/periodos.service';
import { calcularQuadro, hojeEmSaoPaulo } from '../../core/apontamento/calculo';
import { formatarData, formatarMinutos } from '../../core/formato';
import { Divisao } from '../../core/ui/divisao';
import { AvisoFlutuante } from '../../core/ui/aviso';

type Aba = 'pend' | 'val' | 'rec';

/** Momento da API (ISO, UTC) como dia em São Paulo: "15/12/2026". */
function diaEmSaoPaulo(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
}

/** P10: data de e até, profissional, OS e período; vazio é "todos". */
export interface FiltroValidacao {
  de: string;
  ate: string;
  pessoaId: string;
  osId: string;
  periodoId: string;
}

const SEM_FILTRO: FiltroValidacao = { de: '', ate: '', pessoaId: '', osId: '', periodoId: '' };

/** P10: os filtros se combinam; a mesma regra vale para as três abas. */
export function filtrar(
  lista: ApontamentoParaValidar[],
  f: FiltroValidacao,
): ApontamentoParaValidar[] {
  return lista.filter(
    (a) =>
      (!f.de || a.data >= f.de) &&
      (!f.ate || a.data <= f.ate) &&
      (!f.pessoaId || a.pessoa.id === f.pessoaId) &&
      (!f.osId || a.os.id === f.osId) &&
      (!f.periodoId || a.periodo?.id === f.periodoId),
  );
}

function distintos(
  lista: ApontamentoParaValidar[],
  chave: (a: ApontamentoParaValidar) => { id: string; nome: string },
): { id: string; nome: string }[] {
  const mapa = new Map<string, string>();
  for (const a of lista) {
    const { id, nome } = chave(a);
    mapa.set(id, nome);
  }
  return [...mapa]
    .map(([id, nome]) => ({ id, nome }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** APR-01 a APR-05, P5 e P7 a P10: a gestão valida, ajusta, recusa e desfaz. */
@Component({
  selector: 'app-validacao',
  imports: [ReactiveFormsModule, NgTemplateOutlet, Divisao, AvisoFlutuante],
  templateUrl: './validacao.html',
  styleUrl: './validacao.scss',
})
export class Validacao {
  private readonly api = inject(ValidacaoService);
  private readonly sessao = inject(SessaoService);
  private readonly periodosApi = inject(PeriodosService);

  protected readonly fmt = { formatarData, formatarMinutos, diaEmSaoPaulo };
  protected readonly hoje = hojeEmSaoPaulo();

  /** Listas como vieram da API: os filtros (P10) valem sobre elas. */
  private readonly todos = signal<ListaValidacao>({ pendentes: [], validados: [], recusados: [] });
  protected readonly aba = signal<Aba>('pend');
  protected readonly filtro = signal<FiltroValidacao>(SEM_FILTRO);
  protected readonly periodos = signal<Periodo[]>([]);

  protected readonly pendentes = computed(() => filtrar(this.todos().pendentes, this.filtro()));
  protected readonly validados = computed(() => filtrar(this.todos().validados, this.filtro()));
  protected readonly recusados = computed(() => filtrar(this.todos().recusados, this.filtro()));
  protected readonly qtdFiltros = computed(
    () => Object.values(this.filtro()).filter(Boolean).length,
  );

  /** P10: opções tiradas das próprias listas, que já são só das OS da pessoa. */
  protected readonly opcoesPessoas = computed(() => distintos(this.linhas(), (a) => a.pessoa));
  protected readonly opcoesOs = computed(() =>
    distintos(this.linhas(), (a) => ({ id: a.os.id, nome: a.os.numero })),
  );
  protected readonly opcoesPeriodos = computed(() =>
    [...this.periodos()].sort((a, b) => b.inicio.localeCompare(a.inicio)),
  );
  private readonly linhas = computed(() => {
    const t = this.todos();
    return [...t.pendentes, ...t.validados, ...t.recusados];
  });
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly selecionados = signal<ReadonlySet<string>>(new Set());

  protected readonly recusando = signal<ApontamentoParaValidar | null>(null);
  protected readonly editando = signal<ApontamentoParaValidar | null>(null);
  protected readonly opcoesAjuste = signal<OpcaoAjuste[]>([]);

  /** Quantos dos pendentes estão marcados: com zero, Validar selecionados fica cinza. */
  protected readonly qtdSelecionados = computed(
    () => this.pendentes().filter((a) => this.selecionados().has(a.id)).length,
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly ehAdmin = computed(() => this.sessao.perfis().includes('ADMIN'));

  protected readonly totalAguardando = computed(() =>
    this.pendentes().reduce((s, a) => s + a.minutosAFaturar, 0),
  );
  protected readonly extraAguardando = computed(() =>
    this.pendentes().reduce((s, a) => s + a.minutosExtra, 0),
  );
  /** Quanto a extra pendente vira ao validar, já multiplicada pelo percentual. */
  protected readonly extraAoValidar = computed(() =>
    this.pendentes().reduce(
      (s, a) => s + a.minutosAFaturar - a.minutosRegulares - a.minutosBanco,
      0,
    ),
  );
  /** Período atual: o aberto mais antigo. */
  protected readonly periodoAtual = signal<Periodo | null>(null);

  protected readonly formRecusa = new FormGroup({
    motivo: new FormControl('', { nonNullable: true }),
  });

  protected readonly formAjuste = new FormGroup({
    data: new FormControl('', { nonNullable: true }),
    itemOsId: new FormControl('', { nonNullable: true }),
    entrada: new FormControl('', { nonNullable: true }),
    saida: new FormControl('', { nonNullable: true }),
    descricao: new FormControl('', { nonNullable: true }),
    justificativa: new FormControl('', { nonNullable: true }),
  });

  private readonly valoresAjuste = signal(this.formAjuste.getRawValue());
  protected readonly quadroAjuste = computed(() => {
    const v = this.valoresAjuste();
    return calcularQuadro(v.entrada, v.saida);
  });

  constructor() {
    this.formAjuste.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.valoresAjuste.set(this.formAjuste.getRawValue()));
    this.carregar();
    this.periodosApi.periodosDoFaturamento().subscribe({
      next: (lista) => {
        this.periodos.set(lista);
        const abertos = lista
          .filter((p) => p.status === 'ABERTO')
          .sort((a, b) => a.inicio.localeCompare(b.inicio));
        this.periodoAtual.set(abertos[0] ?? null);
      },
      // O indicador do período é só informativo: sem ele, a tela segue.
      error: () => this.periodoAtual.set(null),
    });
  }

  protected readonly abas: { id: Aba; rotulo: string }[] = [
    { id: 'pend', rotulo: 'Aguardando validação' },
    { id: 'val', rotulo: 'Validados' },
    { id: 'rec', rotulo: 'Recusados' },
  ];

  protected quantos(qual: Aba): number {
    if (qual === 'pend') return this.pendentes().length;
    return qual === 'val' ? this.validados().length : this.recusados().length;
  }

  protected mudarFiltro(campo: keyof FiltroValidacao, valor: string): void {
    this.filtro.update((f) => ({ ...f, [campo]: valor }));
  }

  protected limparFiltros(): void {
    this.filtro.set(SEM_FILTRO);
  }

  /** P9: o recusado volta a aguardar; a API confere saldo, dia e período de novo. */
  protected desfazerRecusa(a: ApontamentoParaValidar): void {
    this.executar(
      this.api.desfazerRecusa(a.id),
      'Recusa desfeita: o apontamento voltou a aguardar validação.',
    );
  }

  protected marcado(id: string): boolean {
    return this.selecionados().has(id);
  }

  protected alternar(id: string, marcado: boolean): void {
    const s = new Set(this.selecionados());
    if (marcado) s.add(id);
    else s.delete(id);
    this.selecionados.set(s);
  }

  protected validar(a: ApontamentoParaValidar): void {
    this.executar(this.api.validar([a.id]), 'Apontamento validado.');
  }

  protected validarSelecionados(): void {
    const ids = this.pendentes()
      .map((a) => a.id)
      .filter((id) => this.selecionados().has(id));
    if (!ids.length) {
      this.aviso.set({ tipo: 'err', texto: 'Selecione ao menos um apontamento.' });
      return;
    }
    this.executar(
      this.api.validar(ids),
      ids.length === 1 ? 'Apontamento validado.' : `${ids.length} apontamentos validados.`,
    );
  }

  protected desfazer(a: ApontamentoParaValidar): void {
    this.executar(this.api.desfazer(a.id), 'Validação desfeita.');
  }

  protected abrirRecusa(a: ApontamentoParaValidar): void {
    this.editando.set(null);
    this.formRecusa.reset({ motivo: '' });
    this.recusando.set(a);
    this.aviso.set(null);
    this.levarAoFormulario('#rej-motivo');
  }

  protected recusar(): void {
    const a = this.recusando();
    if (!a) return;
    const motivo = this.formRecusa.getRawValue().motivo.trim();
    this.executar(this.api.recusar(a.id, motivo), 'Apontamento recusado.');
  }

  protected abrirAjuste(a: ApontamentoParaValidar): void {
    this.recusando.set(null);
    this.aviso.set(null);
    this.opcoesAjuste.set([{ itemOsId: a.itemOsId, os: a.os, perfil: a.perfil }]);
    this.formAjuste.reset({
      data: a.data,
      itemOsId: a.itemOsId,
      entrada: a.entrada,
      saida: a.saida,
      descricao: a.descricao,
      justificativa: '',
    });
    this.editando.set(a);
    this.levarAoFormulario('#ed-data');
    this.api.opcoes(a.id).subscribe({
      next: (opcoes) => this.opcoesAjuste.set(opcoes),
      error: (e: unknown) => this.aviso.set({ tipo: 'err', texto: mensagemDeErro(e) }),
    });
  }

  protected ajustar(): void {
    const a = this.editando();
    if (!a) return;
    const v = this.formAjuste.getRawValue();
    this.executar(
      this.api.ajustar(a.id, {
        ...v,
        descricao: v.descricao.trim(),
        justificativa: v.justificativa.trim(),
      }),
      `Apontamento de ${a.pessoa.nome} ajustado.`,
    );
  }

  protected cancelar(): void {
    this.recusando.set(null);
    this.editando.set(null);
  }

  /** Volta ao topo da tela, onde o cartão abre, e põe o foco no primeiro campo. */
  private levarAoFormulario(campo: string): void {
    afterNextRender(
      () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        this.host.nativeElement.querySelector<HTMLElement>(campo)?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  private executar(acao: Observable<unknown>, sucesso: string): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.aviso.set(null);
    acao.subscribe({
      next: () => {
        this.ocupado.set(false);
        this.recusando.set(null);
        this.editando.set(null);
        this.selecionados.set(new Set());
        this.aviso.set({ tipo: 'ok', texto: sucesso });
        this.carregar();
      },
      error: (e: unknown) => {
        this.ocupado.set(false);
        this.aviso.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  private carregar(): void {
    this.api.listar().subscribe({
      next: (lista) => {
        this.todos.set(lista);
        this.erroLista.set(null);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erroLista.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }
}
