import { Type, inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { autenticadoGuard, perfilGuard, visitanteGuard } from './core/acesso/guards';
import { itensComPerfis } from './core/acesso/menu';
import { SessaoService } from './core/acesso/sessao.service';
import { Shell } from './layout/shell/shell';
import { Apontar } from './paginas/apontar/apontar';
import { Cadastros } from './paginas/cadastros/cadastros';
import { EmConstrucao } from './paginas/em-construcao/em-construcao';
import { Entrar } from './paginas/entrar/entrar';
import { Faturamento } from './paginas/faturamento/faturamento';
import { Meus } from './paginas/meus/meus';
import { Os } from './paginas/os/os';
import { Periodos } from './paginas/periodos/periodos';
import { Pessoas } from './paginas/pessoas/pessoas';
import { Validacao } from './paginas/validacao/validacao';

/** Telas já prontas; as demais rotas do menu ainda abrem "Em construção". */
const TELAS: Readonly<Record<string, Type<unknown>>> = {
  fornecedores: Cadastros,
  contratos: Cadastros,
  pessoas: Pessoas,
  os: Os,
  apontar: Apontar,
  meus: Meus,
  validacao: Validacao,
  periodos: Periodos,
  faturamento: Faturamento,
};

const telasDoMenu: Routes = itensComPerfis().map((item) => ({
  path: item.rota,
  component: TELAS[item.rota] ?? EmConstrucao,
  title: `${item.titulo} - Riple`,
  // `tela` chega como input da página (P2: a mesma página serve Fornecedores e Contratos).
  data: { titulo: item.titulo, tela: item.rota },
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
