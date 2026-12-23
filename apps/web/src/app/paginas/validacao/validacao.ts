import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { SessaoService } from '../../core/acesso/sessao.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import {
  ApontamentoParaValidar,
  OpcaoAjuste,
  ValidacaoService,
} from '../../core/api/validacao.service';
import { Periodo, PeriodosService } from '../../core/api/periodos.service';
import { calcularQuadro, hojeEmSaoPaulo } from '../../core/apontamento/calculo';
import { formatarData, formatarMinutos } from '../../core/formato';
import { Divisao } from '../../core/ui/divisao';

/** APR-01 a APR-05 e P5: a gestão valida, ajusta, recusa e desfaz. */
@Component({
  selector: 'app-validacao',
  imports: [ReactiveFormsModule, Divisao],
  templateUrl: './validacao.html',
  styleUrl: './validacao.scss',
})
export class Validacao {
  private readonly api = inject(ValidacaoService);
  private readonly sessao = inject(SessaoService);
  private readonly periodosApi = inject(PeriodosService);

  protected readonly fmt = { formatarData, formatarMinutos };
  protected readonly hoje = hojeEmSaoPaulo();

  protected readonly pendentes = signal<ApontamentoParaValidar[]>([]);
  protected readonly validados = signal<ApontamentoParaValidar[]>([]);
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
  private temporizador: ReturnType<typeof setTimeout> | undefined;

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
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
    this.formAjuste.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.valoresAjuste.set(this.formAjuste.getRawValue()));
    this.carregar();
    this.periodosApi.periodosDoFaturamento().subscribe({
      next: (lista) => {
        const abertos = lista
          .filter((p) => p.status === 'ABERTO')
          .sort((a, b) => a.inicio.localeCompare(b.inicio));
        this.periodoAtual.set(abertos[0] ?? null);
      },
      // O indicador do período é só informativo: sem ele, a tela segue.
      error: () => this.periodoAtual.set(null),
    });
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
      this.mostrarAviso({ tipo: 'err', texto: 'Selecione ao menos um apontamento.' });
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
    this.levarAoFormulario('recusa', '#rej-motivo');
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
    this.levarAoFormulario('ajuste', '#ed-data');
    this.api.opcoes(a.id).subscribe({
      next: (opcoes) => this.opcoesAjuste.set(opcoes),
      error: (e: unknown) => this.mostrarAviso({ tipo: 'err', texto: mensagemDeErro(e) }),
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

  /** Rola até o cartão aberto e põe o foco no primeiro campo. */
  private levarAoFormulario(qual: 'ajuste' | 'recusa', campo: string): void {
    afterNextRender(
      () => {
        const raiz = this.host.nativeElement;
        const card = raiz.querySelector<HTMLElement>(`[data-foco="${qual}"]`);
        card?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        raiz.querySelector<HTMLElement>(campo)?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  /** O aviso flutua sobre a tela e some sozinho, para não empurrar o conteúdo. */
  private mostrarAviso(aviso: Aviso): void {
    clearTimeout(this.temporizador);
    this.aviso.set(aviso);
    this.temporizador = setTimeout(() => this.aviso.set(null), aviso.tipo === 'ok' ? 4000 : 8000);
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
        this.mostrarAviso({ tipo: 'ok', texto: sucesso });
        this.carregar();
      },
      error: (e: unknown) => {
        this.ocupado.set(false);
        this.mostrarAviso({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  private carregar(): void {
    this.api.listar().subscribe({
      next: (lista) => {
        this.pendentes.set(lista.pendentes);
        this.validados.set(lista.validados);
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
