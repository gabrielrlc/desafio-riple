import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { rotuloPerfil } from '../../core/acesso/menu';
import { SessaoService } from '../../core/acesso/sessao.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: { '(document:click)': 'fecharMenu()' },
})
export class Shell {
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);

  protected readonly usuario = this.sessao.usuario;
  protected readonly menu = this.sessao.menu;
  protected readonly menuAberto = signal(false);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  constructor() {
    // A tela nova abre no topo: a rolagem volta no mesmo instante da troca, antes
    // de o navegador desenhar a tela nova na posição em que a anterior estava.
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  }

  protected readonly tituloTela = computed(() => {
    const rota = this.url().split(/[/?#]/).filter(Boolean)[0] ?? '';
    return this.menu().find((i) => i.rota === rota)?.titulo ?? '';
  });

  protected readonly iniciais = computed(() =>
    (this.usuario()?.nome ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join(''),
  );

  protected readonly rotuloPerfis = computed(() =>
    (this.usuario()?.perfis ?? []).map(rotuloPerfil).join(' e '),
  );

  protected readonly rodape = computed(() => {
    const u = this.usuario();
    return u?.unidade?.nome ?? u?.fornecedor?.razaoSocial ?? 'Administração';
  });

  protected alternarMenu(evento: Event): void {
    evento.stopPropagation();
    this.menuAberto.update((v) => !v);
  }

  protected fecharMenu(): void {
    this.menuAberto.set(false);
  }

  protected sair(): void {
    this.menuAberto.set(false);
    this.sessao.sair();
    void this.router.navigateByUrl('/entrar');
  }
}
