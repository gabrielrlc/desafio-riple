import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Apontamento,
  ApontamentoService,
  StatusApontamento,
} from '../../core/api/apontamento.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import { formatarData, formatarMinutos } from '../../core/formato';

const ROTULO_STATUS: Readonly<Record<StatusApontamento, string>> = {
  ENVIADO: 'Aguardando validação',
  VALIDADO: 'Validado',
  REJEITADO: 'Devolvido',
};

const CLASSE_STATUS: Readonly<Record<StatusApontamento, string>> = {
  ENVIADO: 'info',
  VALIDADO: 'ok',
  REJEITADO: 'err',
};

@Component({
  selector: 'app-meus',
  templateUrl: './meus.html',
})
export class Meus {
  private readonly api = inject(ApontamentoService);
  private readonly router = inject(Router);

  protected readonly fmt = { formatarData, formatarMinutos };

  protected readonly apontamentos = signal<Apontamento[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);
  /** Aviso deixado pela tela de correção ao reenviar (state da navegação). */
  protected readonly aviso = signal<Aviso | null>(
    (this.router.currentNavigation()?.extras.state?.['aviso'] as Aviso | undefined) ?? null,
  );

  constructor() {
    this.api.listar().subscribe({
      next: (lista) => {
        this.apontamentos.set(lista);
        this.erroLista.set(null);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erroLista.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  protected rotuloStatus(s: StatusApontamento): string {
    return ROTULO_STATUS[s];
  }

  protected classeStatus(s: StatusApontamento): string {
    return CLASSE_STATUS[s];
  }

  /** D10: abre a tela de registro em modo correção. */
  protected corrigir(a: Apontamento): void {
    void this.router.navigate(['/apontar'], { queryParams: { corrigir: a.id } });
  }
}
