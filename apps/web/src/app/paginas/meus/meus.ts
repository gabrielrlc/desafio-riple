import { Component, computed, inject, signal } from '@angular/core';
import {
  Apontamento,
  ApontamentoService,
  StatusApontamento,
} from '../../core/api/apontamento.service';
import { mensagemDeErro } from '../../core/api/erro';
import { formatarData, formatarMinutos } from '../../core/formato';
import { Divisao } from '../../core/ui/divisao';

const ROTULO_STATUS: Readonly<Record<StatusApontamento, string>> = {
  ENVIADO: 'Aguardando validação',
  VALIDADO: 'Validado',
  REJEITADO: 'Recusado',
};

const CLASSE_STATUS: Readonly<Record<StatusApontamento, string>> = {
  ENVIADO: 'info',
  VALIDADO: 'ok',
  REJEITADO: 'err',
};

/** P1: o profissional só acompanha; para corrigir, fala com a gestão. */
@Component({
  selector: 'app-meus',
  imports: [Divisao],
  templateUrl: './meus.html',
})
export class Meus {
  private readonly api = inject(ApontamentoService);

  protected readonly fmt = { formatarData, formatarMinutos };

  protected readonly apontamentos = signal<Apontamento[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);

  protected readonly contagem = computed(() => {
    const lista = this.apontamentos();
    const de = (s: StatusApontamento) => lista.filter((a) => a.status === s);
    return {
      enviados: de('ENVIADO').length,
      validados: de('VALIDADO').length,
      faturadas: de('VALIDADO').reduce((t, a) => t + (a.minutosFaturaveis ?? 0), 0),
      recusados: de('REJEITADO').length,
      total: lista.length,
    };
  });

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
}
