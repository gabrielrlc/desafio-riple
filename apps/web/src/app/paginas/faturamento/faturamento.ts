import { Component, inject, signal } from '@angular/core';
import { mensagemDeErro } from '../../core/api/erro';
import { Faturamento as Dados, Periodo, PeriodosService } from '../../core/api/periodos.service';
import { formatarData, formatarMinutos, formatarReais } from '../../core/formato';
import { Divisao } from '../../core/ui/divisao';

/** FAT-01, FAT-02 e FAT-04: valor a faturar por profissional e perfil no período. */
@Component({
  selector: 'app-faturamento',
  imports: [Divisao],
  templateUrl: './faturamento.html',
  styleUrl: './faturamento.scss',
})
export class Faturamento {
  private readonly api = inject(PeriodosService);

  protected readonly fmt = { formatarData, formatarMinutos, formatarReais };
  protected readonly periodos = signal<Periodo[]>([]);
  protected readonly selecionado = signal<string | null>(null);
  protected readonly dados = signal<Dados | null>(null);
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);

  constructor() {
    this.api.periodosDoFaturamento().subscribe({
      next: (lista) => {
        this.periodos.set(lista);
        if (lista.length) this.escolher(lista[0].id);
        else this.carregando.set(false);
      },
      error: (e: unknown) => this.falhar(e),
    });
  }

  protected escolher(id: string): void {
    this.selecionado.set(id);
    this.api.faturamento(id).subscribe({
      next: (d) => {
        this.dados.set(d);
        this.erro.set(null);
        this.carregando.set(false);
      },
      error: (e: unknown) => this.falhar(e),
    });
  }

  private falhar(e: unknown): void {
    this.erro.set(mensagemDeErro(e));
    this.carregando.set(false);
  }
}
