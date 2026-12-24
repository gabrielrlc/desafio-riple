import { ElementRef, Injector, afterNextRender, signal } from '@angular/core';

/** Tempo que o item recém-cadastrado fica destacado (P13, D70). */
export const DESTAQUE_MS = 3000;

/**
 * D70: depois de cadastrar, rola a tela até o item novo e o destaca por alguns
 * segundos, como a OS nova (P13). O item da lista leva `[attr.<atributo>]="id"`
 * e `[class.destaque]="destaque.id() === id"`.
 */
export class Destaque {
  readonly id = signal<string | null>(null);

  constructor(
    private readonly host: ElementRef<HTMLElement>,
    private readonly injector: Injector,
    private readonly atributo: string,
  ) {}

  /** Chamar depois que a lista recarregada já tem o item. */
  marcar(id: string): void {
    this.id.set(id);
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>(`[${this.atributo}="${id}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      { injector: this.injector },
    );
    setTimeout(() => {
      if (this.id() === id) this.id.set(null);
    }, DESTAQUE_MS);
  }
}
