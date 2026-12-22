import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Perfil, menuDoUsuario } from './menu';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfis: Perfil[];
  unidade: { id: string; nome: string; sigla: string } | null;
  fornecedor: { id: string; razaoSocial: string } | null;
}

export interface Sessao {
  token: string;
  usuario: Usuario;
}

export const CHAVE_SESSAO = 'riple.sessao';

function lerSessaoGuardada(): Sessao | null {
  try {
    const bruto = localStorage.getItem(CHAVE_SESSAO);
    if (!bruto) return null;
    const s = JSON.parse(bruto) as Sessao;
    return s && typeof s.token === 'string' && s.usuario ? s : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly http = inject(HttpClient);
  private readonly sessao = signal<Sessao | null>(lerSessaoGuardada());

  readonly token = computed(() => this.sessao()?.token ?? null);
  readonly usuario = computed(() => this.sessao()?.usuario ?? null);
  readonly autenticado = computed(() => this.sessao() !== null);
  readonly perfis = computed<Perfil[]>(() => this.usuario()?.perfis ?? []);
  readonly menu = computed(() => menuDoUsuario(this.perfis()));

  login(email: string, senha: string): Observable<Sessao> {
    return this.http
      .post<Sessao>('/api/acesso/login', { email, senha })
      .pipe(tap((s) => this.guardar(s)));
  }

  /** Atualiza os dados do usuário com GET /api/acesso/eu (se houver sessão). */
  atualizar(): void {
    const atual = this.sessao();
    if (!atual) return;
    this.http.get<Usuario>('/api/acesso/eu').subscribe({
      next: (usuario) => {
        const agora = this.sessao();
        if (agora) this.guardar({ token: agora.token, usuario });
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 401) this.sair();
      },
    });
  }

  /** Primeira rota do menu do usuário, ou /entrar se não houver. */
  rotaInicial(): string {
    const primeiro = this.menu()[0];
    return primeiro ? `/${primeiro.rota}` : '/entrar';
  }

  sair(): void {
    localStorage.removeItem(CHAVE_SESSAO);
    this.sessao.set(null);
  }

  private guardar(s: Sessao): void {
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s));
    this.sessao.set(s);
  }
}
