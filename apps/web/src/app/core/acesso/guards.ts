import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Perfil } from './menu';
import { SessaoService } from './sessao.service';

/** Sem sessão, manda para /entrar. */
export const autenticadoGuard: CanActivateFn = () => {
  const sessao = inject(SessaoService);
  return sessao.autenticado() ? true : inject(Router).parseUrl('/entrar');
};

/** Só deixa passar quem tem algum dos perfis; os demais vão para a página inicial deles. */
export function perfilGuard(...perfis: Perfil[]): CanActivateFn {
  return () => {
    const sessao = inject(SessaoService);
    const router = inject(Router);
    if (!sessao.autenticado()) return router.parseUrl('/entrar');
    if (sessao.perfis().some((p) => perfis.includes(p))) return true;
    return router.parseUrl(sessao.rotaInicial());
  };
}

/** Tela de login: quem já entrou vai direto para a primeira tela do menu. */
export const visitanteGuard: CanActivateFn = () => {
  const sessao = inject(SessaoService);
  if (!sessao.autenticado() || sessao.menu().length === 0) return true;
  return inject(Router).parseUrl(sessao.rotaInicial());
};
