import { Component, effect, input, output } from '@angular/core';
import { Aviso } from '../api/erro';

/**
 * D58: o aviso de sucesso ou erro flutua no canto inferior direito e some
 * sozinho, para não empurrar nem cobrir o conteúdo da tela.
 */
@Component({
  selector: 'app-aviso',
  template: `
    @if (aviso(); as a) {
      <div class="avisos">
        <div
          class="msg flutuante"
          [class.ok]="a.tipo === 'ok'"
          [class.err]="a.tipo === 'err'"
          role="status"
          [attr.data-testid]="testid()"
        >
          {{ a.texto }}
        </div>
      </div>
    }
  `,
})
export class AvisoFlutuante {
  readonly aviso = input<Aviso | null>(null);
  readonly testid = input.required<string>();
  readonly fechou = output<void>();

  constructor() {
    effect((aoTrocar) => {
      const a = this.aviso();
      if (!a) return;
      const t = setTimeout(() => this.fechou.emit(), a.tipo === 'ok' ? 4000 : 8000);
      aoTrocar(() => clearTimeout(t));
    });
  }
}
