import { Component, ElementRef, Injector, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { Perfil, rotuloPerfil } from '../../core/acesso/menu';
import { SessaoService } from '../../core/acesso/sessao.service';
import {
  CadastrosService,
  Fornecedor,
  NovaPessoa,
  Pessoa,
  PessoaEditada,
  Unidade,
} from '../../core/api/cadastros.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import { AvisoFlutuante } from '../../core/ui/aviso';
import { Destaque } from '../../core/ui/destaque';

export const PERFIS: readonly Perfil[] = ['ADMIN', 'GESTOR', 'ATE'];

@Component({
  selector: 'app-pessoas',
  imports: [ReactiveFormsModule, AvisoFlutuante],
  templateUrl: './pessoas.html',
  styleUrl: './pessoas.scss',
})
export class Pessoas {
  private readonly api = inject(CadastrosService);
  private readonly sessao = inject(SessaoService);
  /** D70: a pessoa recém-cadastrada fica destacada na lista, com a tela rolando até ela. */
  protected readonly pessoaNova = new Destaque(
    inject<ElementRef<HTMLElement>>(ElementRef),
    inject(Injector),
    'data-pessoa',
  );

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
  /** #30: pessoa com pedido de inativar ou reativar em andamento. */
  protected readonly mudando = signal<string | null>(null);
  /** C1: o formulário abre pelo botão do topo, para cadastrar ou editar. */
  protected readonly novaAberta = signal(false);
  protected readonly editando = signal<Pessoa | null>(null);
  protected readonly formAberto = computed(() => this.novaAberta() || this.editando() !== null);
  /** AC-04: a pessoa editada é quem está logado. */
  protected readonly editandoASiMesmo = computed(
    () => this.editando()?.id === this.sessao.usuario()?.id,
  );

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

  protected ehVoce(p: Pessoa): boolean {
    return p.id === this.sessao.usuario()?.id;
  }

  protected abrirNova(): void {
    this.editando.set(null);
    this.prepararForm(null);
    this.novaAberta.set(true);
    focarNoTopo('#pes-nome');
  }

  protected editar(p: Pessoa): void {
    this.novaAberta.set(false);
    this.prepararForm(p);
    this.editando.set(p);
    focarNoTopo('#pes-nome');
  }

  protected cancelar(): void {
    this.novaAberta.set(false);
    this.editando.set(null);
    this.prepararForm(null);
  }

  /** C1: inativar pede confirmação; reativar, não. */
  protected mudarSituacao(p: Pessoa, ativo: boolean): void {
    if (this.mudando()) return;
    if (
      !ativo &&
      !confirm(
        `Inativar ${p.nome}? A pessoa não entra mais no sistema e não pode ser alocada. O histórico dela continua.`,
      )
    ) {
      return;
    }
    this.mudando.set(p.id);
    this.api.mudarSituacaoPessoa(p.id, ativo).subscribe({
      next: (atualizada) => {
        this.mudando.set(null);
        this.aviso.set({
          tipo: 'ok',
          texto: ativo
            ? `${atualizada.nome} reativada.`
            : `${atualizada.nome} inativada. O histórico continua no sistema.`,
        });
        this.carregar();
      },
      error: (e: unknown) => {
        this.mudando.set(null);
        this.aviso.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  /** Na edição, CPF e senha não mudam: os campos saem da validação. */
  private prepararForm(p: Pessoa | null): void {
    const c = this.form.controls;
    this.form.reset({
      nome: p?.nome ?? '',
      email: p?.email ?? '',
      perfis: {
        ADMIN: !!p?.perfis.includes('ADMIN'),
        GESTOR: !!p?.perfis.includes('GESTOR'),
        ATE: !!p?.perfis.includes('ATE'),
      },
      unidadeId: p?.unidade?.id ?? '',
      fornecedorId: p?.fornecedor?.id ?? '',
    });
    for (const controle of [c.cpf, c.senha]) {
      if (p) controle.disable();
      else controle.enable();
    }
    if (p && this.ehVoce(p)) c.perfis.disable();
    else c.perfis.enable();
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
      inativas: lista.filter((p) => !p.ativo).length,
      profissionais: com('ATE'),
      profissionaisInativos: lista.filter((p) => !p.ativo && p.perfis.includes('ATE')).length,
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
    // AC-04: os perfis de quem edita a si mesmo ficam travados, mas seguem no envio.
    const perfis = PERFIS.filter((p) => v.perfis[p]);
    const problema = this.validar(perfis);
    if (problema) {
      this.form.markAllAsTouched();
      this.aviso.set({ tipo: 'err', texto: problema });
      return;
    }
    const vinculo: Pick<PessoaEditada, 'unidadeId' | 'fornecedorId'> = {};
    if (v.perfis.GESTOR) vinculo.unidadeId = v.unidadeId;
    if (v.perfis.ATE) vinculo.fornecedorId = v.fornecedorId;
    const base = { nome: v.nome.trim(), email: v.email.trim(), perfis, ...vinculo };
    const editada = this.editando();
    const pedido = editada
      ? this.api.editarPessoa(editada.id, base)
      : this.api.criarPessoa({ ...base, cpf: v.cpf.trim(), senha: v.senha } satisfies NovaPessoa);

    this.enviando.set(true);
    this.aviso.set(null);
    pedido.subscribe({
      next: (p) => {
        this.enviando.set(false);
        this.cancelar();
        this.aviso.set({
          tipo: 'ok',
          texto: editada ? `Dados de ${p.nome} salvos.` : `Pessoa ${p.nome} cadastrada.`,
        });
        this.carregar(editada ? undefined : () => this.pessoaNova.marcar(p.id));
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

  private carregar(depois?: () => void): void {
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
        depois?.();
      },
      error: (e: unknown) => {
        this.erroLista.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }
}

function focarNoTopo(seletor: string): void {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(() => document.querySelector<HTMLElement>(seletor)?.focus({ preventScroll: true }));
}

function alternarObrigatorio(controle: FormControl<string>, obrigatorio: boolean): void {
  if (obrigatorio) controle.addValidators(Validators.required);
  else controle.removeValidators(Validators.required);
  controle.updateValueAndValidity({ emitEvent: false });
}
