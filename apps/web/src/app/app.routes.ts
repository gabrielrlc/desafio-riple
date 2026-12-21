import { Routes } from '@angular/router';
import { Inicio } from './paginas/inicio/inicio';

export const routes: Routes = [
  { path: '', component: Inicio, title: 'Desafio Riple' },
  { path: '**', redirectTo: '' },
];
