import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import { PeriodosService, ResumoPeriodo } from '../../core/api/periodos.service';
import { formatarData, formatarMinutos } from '../../core/formato';
import { AvisoFlutuante } from '../../core/ui/aviso';

/** PER-01, PER-05, PER-08, PER-12 e P6: o administrador cria, fecha e reabre. */
@Component({
  selector: 'app-periodos',
  imports: [ReactiveFormsModule, AvisoFlutuante],
  templateUrl: './periodos.html',
  styleUrl: './periodos.scss',
})
export class Periodos {
  private readonly api = inject(PeriodosService);

  protected readonly fmt = { formatarData, formatarMinutos };
  protected readonly periodos = signal<ResumoPeriodo[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly ocupado = signal(false);

  protected readonly resumo = computed(() => {
    const lista = this.periodos();
    const abertos = lista
      .filter((p) => p.status === 'ABERTO')
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
    return {
      abertos: abertos.length,
      fechados: lista.length - abertos.length,
      proximo: abertos[0] ?? null,
      pendencias: lista.reduce((t, p) => t + p.pendentes, 0),
    };
  });

  protected readonly form = new FormGroup({
    nome: new FormControl('', { nonNullable: true }),
    inicio: new FormControl('', { nonNullable: true }),
    fim: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    this.carregar();
  }

  protected criar(): void {
    const v = this.form.getRawValue();
    const nome = v.nome.trim();
    this.executar(this.api.criar({ ...v, nome }), `Período ${nome} criado.`, () =>
      this.form.reset({ nome: '', inicio: '', fim: '' }),
    );
  }

  protected fechar(p: ResumoPeriodo): void {
    this.executar(this.api.fechar(p.id), `Período ${p.nome} fechado.`);
  }

  protected reabrir(p: ResumoPeriodo): void {
    this.executar(this.api.reabrir(p.id), `Período ${p.nome} reaberto.`);
  }

  private executar(acao: Observable<unknown>, sucesso: string, depois?: () => void): void {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.aviso.set(null);
    acao.subscribe({
      next: () => {
        this.ocupado.set(false);
        depois?.();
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
        this.periodos.set(lista);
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
