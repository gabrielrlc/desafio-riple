import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { autenticadoGuard, perfilGuard, visitanteGuard } from './core/acesso/guards';
import { itensComPerfis } from './core/acesso/menu';
import { SessaoService } from './core/acesso/sessao.service';
import { Shell } from './layout/shell/shell';
import { EmConstrucao } from './paginas/em-construcao/em-construcao';
import { Entrar } from './paginas/entrar/entrar';

const telasDoMenu: Routes = itensComPerfis().map((item) => ({
  path: item.rota,
  component: EmConstrucao,
  title: `${item.titulo} - Riple`,
  data: { titulo: item.titulo },
  canActivate: [perfilGuard(...item.perfis)],
}));

export const routes: Routes = [
  { path: 'entrar', component: Entrar, title: 'Entrar - Riple', canActivate: [visitanteGuard] },
  {
    path: '',
    component: Shell,
    canActivate: [autenticadoGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => inject(Router).parseUrl(inject(SessaoService).rotaInicial()),
      },
      ...telasDoMenu,
    ],
  },
  { path: '**', redirectTo: '' },
];
