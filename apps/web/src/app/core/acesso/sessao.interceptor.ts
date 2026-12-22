import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SessaoService } from './sessao.service';

const ROTA_LOGIN = '/api/acesso/login';

export const sessaoInterceptor: HttpInterceptorFn = (req, next) => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  const ehLogin = req.url.endsWith(ROTA_LOGIN);
  const token = sessao.token();

  const pedido =
    token && !ehLogin ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(pedido).pipe(
    catchError((erro: unknown) => {
      if (erro instanceof HttpErrorResponse && erro.status === 401 && !ehLogin) {
        sessao.sair();
        void router.navigateByUrl('/entrar');
      }
      return throwError(() => erro);
    }),
  );
};
