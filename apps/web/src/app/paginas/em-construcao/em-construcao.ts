import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Tela provisória: mostra o título vindo do `data.titulo` da rota. */
@Component({
  selector: 'app-em-construcao',
  template: `
    <h2>{{ titulo }}</h2>
    <p class="sub">Em construção.</p>
    <div class="card muted">Esta tela entra nos próximos módulos.</div>
  `,
})
export class EmConstrucao {
  protected readonly titulo: string = inject(ActivatedRoute).snapshot.data['titulo'] ?? '';
}
