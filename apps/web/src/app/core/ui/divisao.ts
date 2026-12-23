import { Component, input } from '@angular/core';
import { formatarMinutos } from '../formato';

/**
 * D55 (visual da v6): o que não é hora regular aparece em etiquetas.
 * Banco em azul, extra em laranja (com o percentual, quando conhecido)
 * e um traço quando o dia não tem nenhum dos dois.
 */
@Component({
  selector: 'app-divisao',
  host: { class: 'divisao' },
  template: `
    @if (banco() > 0) {
      <span class="chip banco">{{ fmt(banco()) }} banco</span>
    }
    @if (extra() > 0) {
      <span class="chip extra"
        >{{ fmt(extra()) }} extra{{ percentual() ? ' × ' + percentual() + '%' : '' }}</span
      >
    }
    @if (banco() <= 0 && extra() <= 0) {
      <span class="chip nada">—</span>
    }
  `,
})
export class Divisao {
  readonly banco = input.required<number>();
  readonly extra = input.required<number>();
  readonly percentual = input<number | null>(null);

  protected readonly fmt = formatarMinutos;
}
