import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import {
  Apontamento,
  ApontamentoService,
  NovoApontamento,
  OpcaoApontamento,
} from '../../core/api/apontamento.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import { calcularQuadro, hojeEmSaoPaulo } from '../../core/apontamento/calculo';
import { formatarMinutos } from '../../core/formato';

export const ENTRADA_PADRAO = '08:00';
export const SAIDA_PADRAO = '17:00';

/** Aviso que a tela Meus apontamentos mostra ao chegar pelo reenvio (state da navegação). */
export const AVISO_REENVIO: Aviso = { tipo: 'ok', texto: 'Apontamento corrigido e reenviado.' };

@Component({
  selector: 'app-apontar',
  imports: [ReactiveFormsModule],
  templateUrl: './apontar.html',
  styleUrl: './apontar.scss',
})
export class Apontar {
  private readonly api = inject(ApontamentoService);
  private readonly router = inject(Router);

  protected readonly fmt = { formatarMinutos };
  /** AP-03: não se aponta em data futura. */
  protected readonly hoje = hojeEmSaoPaulo();

  protected readonly opcoes = signal<OpcaoApontamento[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly enviando = signal(false);
  /** D10: apontamento devolvido em correção (rota `apontar?corrigir=<id>`). */
  protected readonly editando = signal<Apontamento | null>(null);

  protected readonly form = new FormGroup({
    data: new FormControl(this.hoje, { nonNullable: true }),
    itemOsId: new FormControl('', { nonNullable: true }),
    entrada: new FormControl(ENTRADA_PADRAO, { nonNullable: true }),
    saida: new FormControl(SAIDA_PADRAO, { nonNullable: true }),
    descricao: new FormControl('', { nonNullable: true }),
  });

  private readonly valores = signal(this.form.getRawValue());

  private readonly resultado = computed(() => {
    const v = this.valores();
    return calcularQuadro(v.entrada, v.saida);
  });
  protected readonly erroQuadro = computed(() => {
    const r = this.resultado();
    return 'erro' in r ? r.erro : null;
  });
  protected readonly quadro = computed(() => {
    const r = this.resultado();
    return 'erro' in r ? null : r;
  });
  /** AP-10: percentual da extra do contrato do perfil escolhido. */
  protected readonly percentual = computed(() => {
    const id = this.valores().itemOsId;
    return this.opcoes().find((o) => o.itemOsId === id)?.percentualExtra ?? null;
  });

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.valores.set(this.form.getRawValue()));
    // A mesma tela serve para registrar e para corrigir: reage à troca do ?corrigir.
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((p) => this.abrir(p.get('corrigir')));
  }

  protected enviar(): void {
    if (this.enviando()) return;
    const v = this.form.getRawValue();
    const dados: NovoApontamento = {
      itemOsId: v.itemOsId,
      data: v.data,
      entrada: v.entrada,
      saida: v.saida,
      descricao: v.descricao.trim(),
    };
    const ed = this.editando();
    this.enviando.set(true);
    this.aviso.set(null);
    (ed ? this.api.corrigir(ed.id, dados) : this.api.criar(dados)).subscribe({
      next: () => {
        this.enviando.set(false);
        if (ed) {
          void this.router.navigate(['/meus'], { state: { aviso: AVISO_REENVIO } });
          return;
        }
        this.preencher(null);
        this.aviso.set({ tipo: 'ok', texto: 'Horas enviadas para validação.' });
        this.recarregarOpcoes();
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.aviso.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  protected cancelar(): void {
    void this.router.navigate(['/meus']);
  }

  private abrir(corrigirId: string | null): void {
    this.carregando.set(true);
    this.aviso.set(null);
    forkJoin({
      opcoes: this.api.opcoes(),
      lista: corrigirId ? this.api.listar() : of(null),
    }).subscribe({
      next: ({ opcoes, lista }) => {
        this.opcoes.set(opcoes);
        let ed: Apontamento | null = null;
        if (corrigirId && lista) {
          const achado = lista.find((a) => a.id === corrigirId);
          if (!achado) {
            this.aviso.set({ tipo: 'err', texto: 'Apontamento não encontrado.' });
          } else if (achado.status !== 'REJEITADO') {
            this.aviso.set({
              tipo: 'err',
              texto: 'Só o apontamento devolvido pela gestão pode ser corrigido.',
            });
          } else {
            ed = achado;
          }
        }
        this.preencher(ed);
        this.erroLista.set(null);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erroLista.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  /** Campos do apontamento em correção ou os valores iniciais do protótipo. */
  private preencher(ed: Apontamento | null): void {
    this.editando.set(ed);
    this.form.reset({
      data: ed?.data ?? this.hoje,
      itemOsId: ed?.itemOsId ?? this.opcoes()[0]?.itemOsId ?? '',
      entrada: ed?.entrada ?? ENTRADA_PADRAO,
      saida: ed?.saida ?? SAIDA_PADRAO,
      descricao: ed?.descricao ?? '',
    });
  }

  /** Depois do envio, o saldo do perfil muda. */
  private recarregarOpcoes(): void {
    this.api.opcoes().subscribe({
      next: (opcoes) => {
        this.opcoes.set(opcoes);
        this.erroLista.set(null);
      },
      error: (e: unknown) => this.erroLista.set(mensagemDeErro(e)),
    });
  }
}
