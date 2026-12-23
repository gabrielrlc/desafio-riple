import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { Perfil, rotuloPerfil } from '../../core/acesso/menu';
import {
  CadastrosService,
  Fornecedor,
  NovaPessoa,
  Pessoa,
  Unidade,
} from '../../core/api/cadastros.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import { AvisoFlutuante } from '../../core/ui/aviso';

export const PERFIS: readonly Perfil[] = ['ADMIN', 'GESTOR', 'ATE'];

@Component({
  selector: 'app-pessoas',
  imports: [ReactiveFormsModule, AvisoFlutuante],
  templateUrl: './pessoas.html',
})
export class Pessoas {
  private readonly api = inject(CadastrosService);

  protected readonly perfisDisponiveis = PERFIS.map((p) => ({ valor: p, rotulo: rotuloPerfil(p) }));

  protected readonly pessoas = signal<Pessoa[]>([]);
  protected readonly unidades = signal<Unidade[]>([]);
  protected readonly fornecedores = signal<Fornecedor[]>([]);
  protected readonly fornecedoresAtivos = computed(() =>
    this.fornecedores().filter((f) => f.ativo),
  );
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly enviando = signal(false);

  protected readonly form = new FormGroup({
    nome: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    cpf: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    senha: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)],
    }),
    perfis: new FormGroup({
      ADMIN: new FormControl(false, { nonNullable: true }),
      GESTOR: new FormControl(false, { nonNullable: true }),
      ATE: new FormControl(false, { nonNullable: true }),
    }),
    unidadeId: new FormControl('', { nonNullable: true }),
    fornecedorId: new FormControl('', { nonNullable: true }),
  });

  private readonly perfisMarcados = toSignal(this.form.controls.perfis.valueChanges, {
    initialValue: this.form.controls.perfis.getRawValue(),
  });
  /** AC-10: Gestor precisa de unidade. */
  protected readonly exigeUnidade = computed(() => !!this.perfisMarcados().GESTOR);
  /** AC-10: Profissional precisa de fornecedor. */
  protected readonly exigeFornecedor = computed(() => !!this.perfisMarcados().ATE);

  constructor() {
    this.form.controls.perfis.valueChanges.subscribe((p) => {
      alternarObrigatorio(this.form.controls.unidadeId, !!p.GESTOR);
      alternarObrigatorio(this.form.controls.fornecedorId, !!p.ATE);
    });
    this.carregar();
  }

  protected rotulo(perfil: Perfil): string {
    return rotuloPerfil(perfil);
  }

  protected readonly resumo = computed(() => {
    const lista = this.pessoas();
    const com = (perfil: Perfil) => lista.filter((p) => p.perfis.includes(perfil)).length;
    return {
      total: lista.length,
      ativas: lista.filter((p) => p.ativo).length,
      profissionais: com('ATE'),
      gestores: com('GESTOR'),
      admins: com('ADMIN'),
    };
  });

  protected vinculo(p: Pessoa): string {
    const partes = [p.unidade?.nome, p.fornecedor?.razaoSocial].filter(Boolean);
    return partes.length ? partes.join(' · ') : '-';
  }

  protected salvar(): void {
    if (this.enviando()) return;
    const v = this.form.getRawValue();
    const perfis = PERFIS.filter((p) => v.perfis[p]);
    const problema = this.validar(perfis);
    if (problema) {
      this.form.markAllAsTouched();
      this.aviso.set({ tipo: 'err', texto: problema });
      return;
    }
    const dados: NovaPessoa = {
      nome: v.nome.trim(),
      email: v.email.trim(),
      cpf: v.cpf.trim(),
      senha: v.senha,
      perfis,
    };
    if (v.perfis.GESTOR) dados.unidadeId = v.unidadeId;
    if (v.perfis.ATE) dados.fornecedorId = v.fornecedorId;

    this.enviando.set(true);
    this.aviso.set(null);
    this.api.criarPessoa(dados).subscribe({
      next: (p) => {
        this.enviando.set(false);
        this.form.reset();
        this.aviso.set({ tipo: 'ok', texto: `Pessoa ${p.nome} cadastrada.` });
        this.carregar();
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.aviso.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  private validar(perfis: Perfil[]): string | null {
    const c = this.form.controls;
    if (c.nome.invalid) return 'Informe o nome (pelo menos 3 letras).';
    if (c.email.invalid) return 'Informe um e-mail válido.';
    if (c.cpf.invalid) return 'Informe o CPF.';
    if (c.senha.invalid) return 'A senha inicial precisa ter pelo menos 6 caracteres.';
    if (perfis.length === 0) return 'Escolha pelo menos um perfil.';
    if (c.unidadeId.invalid) return 'Gestor precisa de unidade.';
    if (c.fornecedorId.invalid) return 'Profissional precisa de fornecedor.';
    return null;
  }

  private carregar(): void {
    forkJoin({
      pessoas: this.api.listarPessoas(),
      unidades: this.api.listarUnidades(),
      fornecedores: this.api.listarFornecedores(),
    }).subscribe({
      next: ({ pessoas, unidades, fornecedores }) => {
        this.pessoas.set(pessoas);
        this.unidades.set(unidades);
        this.fornecedores.set(fornecedores);
        this.erroLista.set(null);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erroLista.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }
}

function alternarObrigatorio(controle: FormControl<string>, obrigatorio: boolean): void {
  if (obrigatorio) controle.addValidators(Validators.required);
  else controle.removeValidators(Validators.required);
  controle.updateValueAndValidity({ emitEvent: false });
}
