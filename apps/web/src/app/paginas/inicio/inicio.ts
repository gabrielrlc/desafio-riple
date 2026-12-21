import { Component, inject, signal } from '@angular/core';
import { SaudeService } from '../../core/api/saude.service';

type Estado = 'carregando' | 'ok' | 'erro';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {
  private readonly saude = inject(SaudeService);
  protected readonly estado = signal<Estado>('carregando');

  constructor() {
    this.saude.verificar().subscribe({
      next: (r) => this.estado.set(r.status === 'ok' ? 'ok' : 'erro'),
      error: () => this.estado.set('erro'),
    });
  }
}
