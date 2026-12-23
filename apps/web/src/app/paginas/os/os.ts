import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Observable, forkJoin, of } from 'rxjs';
import { SessaoService } from '../../core/acesso/sessao.service';
import {
  CadastrosService,
  Contrato,
  ItemContrato,
  Pessoa,
  Unidade,
} from '../../core/api/cadastros.service';
import { Aviso, mensagemDeErro } from '../../core/api/erro';
import {
  ItemOs,
  NovaOs,
  NovoItemOs,
  OrdemServico,
  OsService,
  StatusOs,
} from '../../core/api/os.service';
import { formatarData, formatarMinutos } from '../../core/formato';
import { AvisoFlutuante } from '../../core/ui/aviso';

/** Consumo a partir do qual a barrinha do saldo fica em alerta. */
export const PERCENTUAL_ALERTA = 80;

const ROTULO_STATUS: Readonly<Record<StatusOs, string>> = {
  ATIVA: 'Ativa',
  SUSPENSA: 'Suspensa',
  ENCERRADA: 'Encerrada',
};

const CLASSE_STATUS: Readonly<Record<StatusOs, string>> = {
  ATIVA: 'ok',
  SUSPENSA: 'warn',
  ENCERRADA: '',
};

interface AcaoStatus {
  para: StatusOs;
  rotulo: string;
}

/** Transições permitidas (simplificação da spec 03): encerrada não volta. */
const ACOES_STATUS: Readonly<Record<StatusOs, readonly AcaoStatus[]>> = {
  ATIVA: [
    { para: 'SUSPENSA', rotulo: 'Suspender' },
    { para: 'ENCERRADA', rotulo: 'Encerrar' },
  ],
  SUSPENSA: [
    { para: 'ATIVA', rotulo: 'Reativar' },
    { para: 'ENCERRADA', rotulo: 'Encerrar' },
  ],
  ENCERRADA: [],
};

/** P11: busca, situação e unidade; vazio é "todas". */
export interface FiltroOs {
  texto: string;
  status: StatusOs | '';
  unidadeId: string;
}

const SEM_FILTRO: FiltroOs = { texto: '', status: '', unidadeId: '' };

/** Sem acento e em minúsculas, para a busca não depender da grafia. */
function normal(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** P11: cada palavra da busca precisa aparecer no número, descrição, SEI, contrato ou fornecedor. */
export function filtrarOs(lista: OrdemServico[], f: FiltroOs): OrdemServico[] {
  const palavras = normal(f.texto).split(/\s+/).filter(Boolean);
  return lista.filter((o) => {
    const alvo = normal(
      [
        o.numero,
        o.descricao,
        o.processoSei ?? '',
        o.contrato.numero,
        o.contrato.fornecedor.razaoSocial,
      ].join(' '),
    );
    return (
      palavras.every((p) => alvo.includes(p)) &&
      (!f.status || o.status === f.status) &&
      (!f.unidadeId || o.unidade.id === f.unidadeId)
    );
  });
}

/** Tempo do destaque da OS recém-aberta (P13). */
const DESTAQUE_MS = 3000;

type LinhaItem = FormGroup<{
  horas: FormControl<number | null>;
  pessoas: FormGroup<Record<string, FormControl<boolean>>>;
}>;

interface Dados {
  os: OrdemServico[];
  contratos: Contrato[];
  unidades: Unidade[];
  pessoas: Pessoa[];
}

@Component({
  selector: 'app-os',
  imports: [ReactiveFormsModule, AvisoFlutuante],
  templateUrl: './os.html',
  styleUrl: './os.scss',
})
export class Os {
  private readonly api = inject(OsService);
  private readonly cadastros = inject(CadastrosService);
  private readonly sessao = inject(SessaoService);

  protected readonly fmt = { formatarData, formatarMinutos };

  /** Admin e Gestor abrem OS, mudam status e alocam. */
  protected readonly podeGerenciar = computed(() =>
    this.sessao.perfis().some((p) => p === 'ADMIN' || p === 'GESTOR'),
  );

  protected readonly ordens = signal<OrdemServico[]>([]);
  protected readonly filtro = signal<FiltroOs>(SEM_FILTRO);
  protected readonly filtradas = computed(() => filtrarOs(this.ordens(), this.filtro()));
  protected readonly qtdFiltros = computed(
    () => Object.values(this.filtro()).filter(Boolean).length,
  );
  protected readonly situacoes: readonly StatusOs[] = ['ATIVA', 'SUSPENSA', 'ENCERRADA'];
  /** P12: o formulário só aparece ao clicar em Nova ordem de serviço. */
  protected readonly novaAberta = signal(false);
  /** P13: a OS recém-aberta, destacada por alguns segundos. */
  protected readonly destacada = signal<string | null>(null);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly contratos = signal<Contrato[]>([]);
  /** P3: o administrador vê as OS de todas as unidades. */
  protected readonly ehAdmin = computed(() => this.sessao.perfis().includes('ADMIN'));

  protected readonly resumo = computed(() => {
    const lista = this.ordens();
    const reservado = lista.reduce((t, o) => t + o.capacidadeMinutos, 0);
    const consumido = lista.reduce((t, o) => t + o.consumidoMinutos, 0);
    const saldo = lista.reduce((t, o) => t + o.saldoMinutos, 0);
    return {
      total: lista.length,
      ativas: lista.filter((o) => o.status === 'ATIVA').length,
      reservado,
      consumido,
      saldo,
      percentualSaldo: reservado ? Math.round((saldo / reservado) * 100) : 0,
    };
  });
  protected readonly unidades = signal<Unidade[]>([]);
  protected readonly pessoas = signal<Pessoa[]>([]);
  protected readonly contratosAtivos = computed(() => this.contratos().filter((c) => c.ativo));

  protected readonly carregando = signal(true);
  protected readonly erroLista = signal<string | null>(null);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly enviando = signal(false);

  /** Aviso da última ação (status ou alocação) feita no cartão de uma OS. */
  protected readonly avisoOs = signal<{ osId: string; aviso: Aviso } | null>(null);
  protected readonly ocupada = signal<string | null>(null);
  /** Profissional escolhido para alocar, por item da OS. */
  private readonly escolhas = signal<Record<string, string>>({});

  /** Perfis do contrato escolhido no formulário (mesma ordem do FormArray `itens`). */
  protected readonly itensContrato = signal<ItemContrato[]>([]);
  /** Profissionais que podem ser alocados no contrato escolhido. */
  protected readonly elegiveisContrato = signal<Pessoa[]>([]);

  protected readonly form = new FormGroup({
    numero: new FormControl('', { nonNullable: true }),
    descricao: new FormControl('', { nonNullable: true }),
    processoSei: new FormControl('', { nonNullable: true }),
    contratoId: new FormControl('', { nonNullable: true }),
    unidadeId: new FormControl('', { nonNullable: true }),
    inicio: new FormControl('', { nonNullable: true }),
    fim: new FormControl('', { nonNullable: true }),
    itens: new FormArray<LinhaItem>([]),
  });

  constructor() {
    this.form.controls.contratoId.valueChanges.subscribe((id) => this.montarItens(id));
    this.form.controls.unidadeId.setValue(this.unidadePadrao());
    this.carregar();
  }

  protected rotuloStatus(s: StatusOs): string {
    return ROTULO_STATUS[s];
  }

  protected classeStatus(s: StatusOs): string {
    return CLASSE_STATUS[s];
  }

  protected acoesStatus(s: StatusOs): readonly AcaoStatus[] {
    return ACOES_STATUS[s];
  }

  protected mudarFiltro(campo: keyof FiltroOs, valor: string): void {
    this.filtro.update((f) => ({ ...f, [campo]: valor }));
  }

  protected limparFiltros(): void {
    this.filtro.set(SEM_FILTRO);
  }

  protected abrirNova(): void {
    this.limpar();
    this.preEscolherContrato();
    this.aviso.set(null);
    this.novaAberta.set(true);
    afterNextRender(
      () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        this.host.nativeElement
          .querySelector<HTMLElement>('#os-numero')
          ?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }

  protected cancelarNova(): void {
    this.novaAberta.set(false);
  }

  protected percentual(i: ItemOs): number {
    if (i.quantidadeMinutos <= 0) return 0;
    return Math.min(100, Math.round((i.consumidoMinutos / i.quantidadeMinutos) * 100));
  }

  protected alto(i: ItemOs): boolean {
    return this.percentual(i) >= PERCENTUAL_ALERTA;
  }

  /** D14: profissionais ativos do fornecedor do contrato, ainda não alocados no item. */
  protected elegiveisItem(o: OrdemServico, i: ItemOs): Pessoa[] {
    const alocados = new Set(i.alocados.map((a) => a.id));
    return this.elegiveis(o.contrato.fornecedor.id).filter((p) => !alocados.has(p.id));
  }

  protected escolha(itemId: string): string {
    return this.escolhas()[itemId] ?? '';
  }

  protected escolher(itemId: string, evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value;
    this.escolhas.update((e) => ({ ...e, [itemId]: valor }));
  }

  protected mudarStatus(o: OrdemServico, acao: AcaoStatus): void {
    if (this.ocupada()) return;
    if (
      acao.para === 'ENCERRADA' &&
      !confirm(`Encerrar a ${o.numero}? Uma OS encerrada não volta a ficar ativa.`)
    ) {
      return;
    }
    this.executar(
      o.id,
      this.api.mudarStatus(o.id, acao.para),
      (nova) => `${nova.numero}: ${ROTULO_STATUS[nova.status].toLowerCase()}.`,
    );
  }

  /** P4: a API recusa se houver apontamento aguardando validação. */
  protected desalocar(o: OrdemServico, i: ItemOs, a: { id: string; nome: string }): void {
    if (this.ocupada()) return;
    this.executar(
      o.id,
      this.api.desalocar(o.id, i.id, a.id),
      () =>
        `${a.nome} removido de ${o.numero} (${i.descricao}). As horas já registradas continuam no histórico e no faturamento.`,
    );
  }

  protected alocar(o: OrdemServico, i: ItemOs): void {
    if (this.ocupada()) return;
    const pessoaId = this.escolha(i.id);
    if (!pessoaId) {
      this.avisoOs.set({ osId: o.id, aviso: { tipo: 'err', texto: 'Escolha o profissional.' } });
      return;
    }
    const nome = this.pessoas().find((p) => p.id === pessoaId)?.nome ?? 'Profissional';
    this.executar(o.id, this.api.alocar(o.id, i.id, pessoaId), () => {
      this.escolhas.update((e) => ({ ...e, [i.id]: '' }));
      return `${nome} alocado em ${i.descricao}.`;
    });
  }

  protected salvar(): void {
    if (this.enviando()) return;
    const v = this.form.getRawValue();
    const problema = this.validarCabecalho(v);
    if (problema) {
      this.aviso.set({ tipo: 'err', texto: problema });
      return;
    }
    const itens: NovoItemOs[] = [];
    const perfis = this.itensContrato();
    for (const [indice, linha] of v.itens.entries()) {
      const item = perfis[indice]!;
      const horas = linha.horas ?? 0;
      const pessoaIds = Object.keys(linha.pessoas).filter((id) => linha.pessoas[id]);
      if (!Number.isInteger(horas) || horas < 0) {
        this.aviso.set({
          tipo: 'err',
          texto: `Informe as horas de "${item.descricao}" em número inteiro, sem negativos.`,
        });
        return;
      }
      if (horas === 0) {
        if (pessoaIds.length) {
          this.aviso.set({
            tipo: 'err',
            texto: `Informe as horas de "${item.descricao}" para alocar profissionais.`,
          });
          return;
        }
        continue;
      }
      const novo: NovoItemOs = { itemContratoId: item.id, quantidadeMinutos: horas * 60 };
      if (pessoaIds.length) novo.pessoaIds = pessoaIds;
      itens.push(novo);
    }
    if (!itens.length) {
      this.aviso.set({ tipo: 'err', texto: 'Informe as horas de pelo menos um perfil.' });
      return;
    }

    const dados: NovaOs = {
      numero: v.numero.trim(),
      descricao: v.descricao.trim(),
      contratoId: v.contratoId,
      unidadeId: v.unidadeId,
      inicio: v.inicio,
      fim: v.fim,
      itens,
    };
    const sei = v.processoSei.trim();
    if (sei) dados.processoSei = sei;

    this.enviando.set(true);
    this.aviso.set(null);
    this.api.criar(dados).subscribe({
      next: (criada) => {
        this.enviando.set(false);
        this.limpar();
        this.novaAberta.set(false);
        this.filtro.set(SEM_FILTRO);
        this.aviso.set({
          tipo: 'ok',
          texto: `${criada.numero} aberta. Ela está destacada na lista.`,
        });
        this.recarregar(criada.id);
      },
      error: (e: unknown) => {
        this.enviando.set(false);
        this.aviso.set({ tipo: 'err', texto: mensagemDeErro(e) });
      },
    });
  }

  private validarCabecalho(v: ReturnType<typeof this.form.getRawValue>): string | null {
    if (!v.numero.trim()) return 'Informe o número da OS.';
    if (!v.descricao.trim()) return 'Informe a descrição da OS.';
    if (!v.contratoId) return 'Escolha o contrato.';
    if (!v.unidadeId) return 'Escolha a unidade.';
    if (!v.inicio || !v.fim) return 'Informe o início e o fim da vigência.';
    if (v.fim <= v.inicio) return 'O fim da vigência deve ser depois do início.';
    return null;
  }

  private executar(
    osId: string,
    chamada: Observable<OrdemServico>,
    texto: (os: OrdemServico) => string,
  ): void {
    this.ocupada.set(osId);
    this.avisoOs.set(null);
    chamada.subscribe({
      next: (nova) => {
        this.ocupada.set(null);
        this.ordens.update((lista) => lista.map((o) => (o.id === nova.id ? nova : o)));
        this.avisoOs.set({ osId, aviso: { tipo: 'ok', texto: texto(nova) } });
      },
      error: (e: unknown) => {
        this.ocupada.set(null);
        this.avisoOs.set({ osId, aviso: { tipo: 'err', texto: mensagemDeErro(e) } });
      },
    });
  }

  /** P13: rola até a OS nova e tira o destaque depois de alguns segundos. */
  private destacar(osId: string): void {
    this.destacada.set(osId);
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLElement>(`[data-os="${osId}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      { injector: this.injector },
    );
    setTimeout(() => {
      if (this.destacada() === osId) this.destacada.set(null);
    }, DESTAQUE_MS);
  }

  private elegiveis(fornecedorId: string): Pessoa[] {
    return this.pessoas().filter(
      (p) => p.ativo && p.perfis.includes('ATE') && p.fornecedor?.id === fornecedorId,
    );
  }

  private montarItens(contratoId: string): void {
    // Escolher de novo o contrato já montado não pode trocar os controles que a tela usa.
    if (contratoId && contratoId === this.contratoMontado) return;
    this.contratoMontado = contratoId;
    const contrato = this.contratos().find((c) => c.id === contratoId);
    const itens = contrato?.itens ?? [];
    const pros = contrato ? this.elegiveis(contrato.fornecedor.id) : [];
    const array = this.form.controls.itens;
    array.clear({ emitEvent: false });
    for (const _ of itens) {
      const marcas: Record<string, FormControl<boolean>> = {};
      for (const p of pros) marcas[p.id] = new FormControl(false, { nonNullable: true });
      array.push(
        new FormGroup({
          horas: new FormControl<number | null>(0),
          pessoas: new FormGroup(marcas),
        }),
        { emitEvent: false },
      );
    }
    this.itensContrato.set(itens);
    this.elegiveisContrato.set(pros);
  }

  private contratoMontado = '';

  private unidadePadrao(): string {
    const u = this.sessao.usuario();
    return u?.perfis.includes('GESTOR') && u.unidade ? u.unidade.id : '';
  }

  private limpar(): void {
    this.form.reset();
    this.form.controls.unidadeId.setValue(this.unidadePadrao());
  }

  /** Como no protótipo: com um só contrato ativo, ele já vem escolhido. */
  private preEscolherContrato(): void {
    const ativos = this.contratos().filter((c) => c.ativo);
    if (ativos.length === 1 && !this.form.controls.contratoId.value) {
      this.form.controls.contratoId.setValue(ativos[0].id);
    }
  }

  private carregar(): void {
    const gerencia = this.podeGerenciar();
    const vazio = of([] as never[]);
    forkJoin({
      os: this.api.listar(),
      contratos: gerencia ? this.cadastros.listarContratos() : vazio,
      unidades: gerencia ? this.cadastros.listarUnidades() : vazio,
      pessoas: gerencia ? this.cadastros.listarPessoas() : vazio,
    }).subscribe({
      next: (d: Dados) => {
        this.ordens.set(d.os);
        this.contratos.set(d.contratos);
        this.unidades.set(d.unidades);
        this.pessoas.set(d.pessoas);
        this.preEscolherContrato();
        this.erroLista.set(null);
        this.carregando.set(false);
      },
      error: (e: unknown) => {
        this.erroLista.set(mensagemDeErro(e));
        this.carregando.set(false);
      },
    });
  }

  /** Depois de abrir uma OS: a lista muda e o disponível dos contratos também. */
  private recarregar(destacar?: string): void {
    forkJoin({ os: this.api.listar(), contratos: this.cadastros.listarContratos() }).subscribe({
      next: ({ os, contratos }) => {
        this.ordens.set(os);
        this.contratos.set(contratos);
        this.preEscolherContrato();
        this.erroLista.set(null);
        if (destacar) this.destacar(destacar);
      },
      error: (e: unknown) => this.erroLista.set(mensagemDeErro(e)),
    });
  }
}
