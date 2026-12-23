import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  ApontamentoService,
  NovoApontamento,
  OpcaoApontamento,
} from '../../core/api/apontamento.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import { calcularQuadro, hojeEmSaoPaulo } from '../../core/apontamento/calculo';
import { formatarMinutos } from '../../core/formato';
import { AvisoFlutuante } from '../../core/ui/aviso';

export const ENTRADA_PADRAO = '08:00';
export const SAIDA_PADRAO = '17:00';

@Component({
  selector: 'app-apontar',
  imports: [ReactiveFormsModule, AvisoFlutuante],
  templateUrl: './apontar.html',
  styleUrl: './apontar.scss',
})
export class Apontar {
  private readonly api = inject(ApontamentoService);

  protected readonly fmt = { formatarMinutos };
  /** AP-03: não se aponta em data futura. */
  protected readonly hoje = hojeEmSaoPaulo();

  protected readonly opcoes = signal<OpcaoApontamento[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly enviando = signal(false);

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
    this.abrir();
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
    this.enviando.set(true);
    this.aviso.set(null);
    this.api.criar(dados).subscribe({
      next: () => {
        this.enviando.set(false);
        this.preencher();
        this.aviso.set({ tipo: 'ok', texto: 'Horas enviadas para validação.' });
        this.recarregarOpcoes();
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.aviso.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  private abrir(): void {
    this.carregando.set(true);
    this.api.opcoes().subscribe({
      next: (opcoes) => {
        this.opcoes.set(opcoes);
        this.preencher();
        this.erroLista.set(null);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erroLista.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  /** Valores iniciais do formulário, iguais aos do protótipo. */
  private preencher(): void {
    this.form.reset({
      data: this.hoje,
      itemOsId: this.opcoes()[0]?.itemOsId ?? '',
      entrada: ENTRADA_PADRAO,
      saida: SAIDA_PADRAO,
      descricao: '',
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
