import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { sessaoInterceptor } from './core/acesso/sessao.interceptor';
import { SessaoService } from './core/acesso/sessao.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([sessaoInterceptor])),
    // Ao abrir com sessão guardada, confere o usuário na API (401 desloga).
    provideAppInitializer(() => inject(SessaoService).atualizar()),
  ],
};
