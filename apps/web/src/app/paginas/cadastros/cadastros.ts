import {
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import {
  CadastrosService,
  Contrato,
  Fornecedor,
  NovoContrato,
} from '../../core/api/cadastros.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import { formatarCnpj, formatarData, formatarMinutos, formatarReais } from '../../core/formato';
import { AvisoFlutuante } from '../../core/ui/aviso';
import { Destaque } from '../../core/ui/destaque';

/** Percentual da hora extra quando o contrato não tem um próprio (D19). */
export const PERCENTUAL_PADRAO = 150;

function novoItem() {
  return new FormGroup({
    descricao: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    horas: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    valorHora: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
  });
}

@Component({
  selector: 'app-cadastros',
  imports: [ReactiveFormsModule, AvisoFlutuante],
  templateUrl: './cadastros.html',
})
export class Cadastros implements OnInit {
  private readonly api = inject(CadastrosService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** P2: a rota escolhe a tela (Fornecedores ou Contratos). */
  readonly tela = input<'fornecedores' | 'contratos'>('fornecedores');

  protected readonly fmt = { formatarCnpj, formatarData, formatarMinutos, formatarReais };
  protected readonly percentualPadrao = PERCENTUAL_PADRAO;

  protected readonly fornecedores = signal<Fornecedor[]>([]);
  protected readonly contratos = signal<Contrato[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);

  protected readonly avisoFornecedor = signal<Aviso | null>(null);
  protected readonly avisoContrato = signal<Aviso | null>(null);
  protected readonly enviandoFornecedor = signal(false);
  protected readonly enviandoContrato = signal(false);
  /** D68: o cadastro novo abre pelo botão do topo, acima da lista. */
  protected readonly novoAberto = signal(false);
  /** D70: o cadastro novo fica destacado na lista, com a tela rolando até ele. */
  protected readonly fornecedorNovo = new Destaque(this.host, this.injector, 'data-fornecedor');
  protected readonly contratoNovo = new Destaque(this.host, this.injector, 'data-contrato');

  protected readonly formFornecedor = new FormGroup({
    razaoSocial: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)],
    }),
    cnpj: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected readonly formContrato = new FormGroup({
    numero: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    objeto: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fornecedorId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    inicio: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fim: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    percentualHoraExtra: new FormControl<number | null>(null, [Validators.min(100)]),
    itens: new FormArray([novoItem()]),
  });

  protected get itens() {
    return this.formContrato.controls.itens;
  }

  /** Profissionais ativos ligados a fornecedores (indicador da tela Fornecedores). */
  protected readonly profissionais = signal<number | null>(null);

  protected readonly resumoFornecedores = computed(() => {
    const lista = this.fornecedores();
    const ativos = lista.filter((f) => f.ativo).length;
    return { total: lista.length, ativos, inativos: lista.length - ativos };
  });

  protected readonly resumoContratos = computed(() => {
    const lista = this.contratos();
    let capacidade = 0;
    let reservado = 0;
    let centavos = 0;
    for (const c of lista) {
      capacidade += c.capacidadeMinutos;
      reservado += c.itens.reduce((t, i) => t + i.reservadoMinutos, 0);
      // Soma em centavos inteiros: dinheiro em ponto flutuante acumula erro.
      centavos += Math.round(Number(c.valorTotal) * 100);
    }
    return {
      total: lista.length,
      capacidade,
      reservado,
      disponivel: capacidade - reservado,
      valor: (centavos / 100).toFixed(2),
    };
  });

  constructor() {
    this.carregar();
  }

  ngOnInit(): void {
    if (this.tela() !== 'fornecedores') return;
    this.api.listarPessoas().subscribe({
      next: (pessoas) =>
        this.profissionais.set(pessoas.filter((p) => p.ativo && p.perfis.includes('ATE')).length),
      // Indicador informativo: sem ele, a tela segue.
      error: () => this.profissionais.set(null),
    });
  }

  protected contratosDo(f: Fornecedor): number {
    return this.contratos().filter((c) => c.fornecedor.id === f.id).length;
  }

  protected fornecedoresAtivos(): Fornecedor[] {
    return this.fornecedores().filter((f) => f.ativo);
  }

  protected abrirNovo(): void {
    this.avisoFornecedor.set(null);
    this.avisoContrato.set(null);
    this.novoAberto.set(true);
    const campo = this.tela() === 'fornecedores' ? '#forn-razao' : '#contr-numero';
    afterNextRender(
      () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        this.host.nativeElement.querySelector<HTMLElement>(campo)?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected fecharNovo(): void {
    this.novoAberto.set(false);
    this.formFornecedor.reset();
    this.limparContrato();
  }

  protected adicionarItem(): void {
    this.itens.push(novoItem());
  }

  protected removerItem(i: number): void {
    if (this.itens.length > 1) this.itens.removeAt(i);
  }

  protected salvarFornecedor(): void {
    if (this.enviandoFornecedor()) return;
    if (this.formFornecedor.invalid) {
      this.formFornecedor.markAllAsTouched();
      this.avisoFornecedor.set({
        tipo: 'err',
        texto: 'Informe a razão social (pelo menos 3 letras) e o CNPJ.',
      });
      return;
    }
    const { razaoSocial, cnpj } = this.formFornecedor.getRawValue();
    this.enviandoFornecedor.set(true);
    this.avisoFornecedor.set(null);
    this.api.criarFornecedor({ razaoSocial: razaoSocial.trim(), cnpj: cnpj.trim() }).subscribe({
      next: (f) => {
        this.enviandoFornecedor.set(false);
        this.formFornecedor.reset();
        this.novoAberto.set(false);
        this.avisoFornecedor.set({ tipo: 'ok', texto: `Fornecedor ${f.razaoSocial} cadastrado.` });
        this.carregar(() => this.fornecedorNovo.marcar(f.id));
      },
      error: (e: unknown) => {
        this.enviandoFornecedor.set(false);
        this.avisoFornecedor.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  protected salvarContrato(): void {
    if (this.enviandoContrato()) return;
    if (this.formContrato.invalid) {
      this.formContrato.markAllAsTouched();
      const perc = this.formContrato.controls.percentualHoraExtra;
      this.avisoContrato.set({
        tipo: 'err',
        texto: perc.hasError('min')
          ? 'O percentual da hora extra não pode ser menor que 100%.'
          : 'Preencha número, objeto, fornecedor, vigência e todos os perfis (horas e valor maiores que zero).',
      });
      return;
    }
    const v = this.formContrato.getRawValue();
    const dados: NovoContrato = {
      numero: v.numero.trim(),
      objeto: v.objeto.trim(),
      fornecedorId: v.fornecedorId,
      inicio: v.inicio,
      fim: v.fim,
      percentualHoraExtra: v.percentualHoraExtra ?? null,
      itens: v.itens.map((i) => ({
        descricao: i.descricao.trim(),
        quantidadeMinutos: Math.trunc(Number(i.horas)) * 60,
        valorHora: Number(i.valorHora).toFixed(2),
      })),
    };
    this.enviandoContrato.set(true);
    this.avisoContrato.set(null);
    this.api.criarContrato(dados).subscribe({
      next: (c) => {
        this.enviandoContrato.set(false);
        this.limparContrato();
        this.novoAberto.set(false);
        this.avisoContrato.set({ tipo: 'ok', texto: `Contrato ${c.numero} cadastrado.` });
        this.carregar(() => this.contratoNovo.marcar(c.id));
      },
      error: (e: unknown) => {
        this.enviandoContrato.set(false);
        this.avisoContrato.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  private limparContrato(): void {
    this.itens.clear();
    this.itens.push(novoItem());
    this.formContrato.reset();
  }

  private carregar(depois?: () => void): void {
    forkJoin({
      fornecedores: this.api.listarFornecedores(),
      contratos: this.api.listarContratos(),
    }).subscribe({
      next: ({ fornecedores, contratos }) => {
        this.fornecedores.set(fornecedores);
        this.contratos.set(contratos);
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
