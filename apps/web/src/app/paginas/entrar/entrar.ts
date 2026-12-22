import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { SessaoService } from '../../core/acesso/sessao.service';

export const ERRO_REDE = 'Não foi possível conectar à API.';

@Component({
  selector: 'app-entrar',
  imports: [ReactiveFormsModule],
  templateUrl: './entrar.html',
  styleUrl: './entrar.scss',
})
export class Entrar {
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    senha: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly enviando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected entrar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.erro.set('Informe o e-mail e a senha.');
      return;
    }
    const { email, senha } = this.form.getRawValue();
    this.enviando.set(true);
    this.erro.set(null);
    this.sessao.login(email.trim(), senha).subscribe({
      next: () => {
        this.enviando.set(false);
        void this.router.navigateByUrl(this.sessao.rotaInicial());
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.erro.set(mensagemDeErro(e));
      },
    });
  }
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    const msg = (e.error as { message?: unknown } | null)?.message;
    if (typeof msg === 'string' && msg) return msg;
    if (Array.isArray(msg) && typeof msg[0] === 'string') return msg[0];
  }
  return ERRO_REDE;
}
