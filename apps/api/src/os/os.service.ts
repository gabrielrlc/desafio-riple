import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { UsuarioSessao } from '../acesso/usuario.js';
import { recusarSeHouver, seDuplicado } from '../cadastros/erros.js';
import { percentualEfetivo } from '../cadastros/regras/contrato.js';
import { deCentavos, paraCentavos } from '../cadastros/regras/dinheiro.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  podeAlocarNoStatus,
  podeMudarStatus,
  motivoParaNaoDesalocar,
  unidadeNaArvore,
  validarAlocacao,
  validarOs,
  type OsNova,
  type StatusOs,
} from './regras/os.js';
import { saldoDoItem } from './regras/saldo.js';

const INCLUIR = {
  unidade: { select: { id: true, nome: true, sigla: true } },
  contrato: {
    select: {
      id: true,
      numero: true,
      percentualHoraExtra: true,
      fornecedor: { select: { id: true, razaoSocial: true } },
    },
  },
  itens: {
    orderBy: { itemContrato: { descricao: 'asc' } },
    include: {
      itemContrato: { select: { descricao: true } },
      alocacoes: {
        orderBy: { pessoa: { nome: 'asc' } },
        select: { pessoa: { select: { id: true, nome: true } } },
      },
      apontamentos: {
        select: {
          status: true,
          minutosRegulares: true,
          minutosBanco: true,
          minutosExtra: true,
          minutosFaturaveis: true,
        },
      },
    },
  },
} satisfies Prisma.OrdemServicoInclude;

type OsCompleta = Prisma.OrdemServicoGetPayload<{ include: typeof INCLUIR }>;

export interface ItemPedido {
  itemContratoId: string;
  quantidadeMinutos: number;
  pessoaIds: string[];
}

export interface OsPedida extends OsNova {
  processoSei: string | null;
  contratoId: string;
  unidadeId: string;
  itens: ItemPedido[];
}

const dataIso = (d: Date) => d.toISOString().slice(0, 10);
const dataBanco = (s: string) => new Date(`${s}T00:00:00Z`);
const nenhum = () => null;

@Injectable()
export class OsService {
  constructor(private readonly prisma: PrismaService) {}

  /** AC-05 e AC-06: admin vê tudo; gestor, a árvore da unidade; ATE, onde está alocado. */
  async listar(usuario: UsuarioSessao) {
    const where = await this.visiveis(usuario);
    const lista = await this.prisma.ordemServico.findMany({
      where,
      include: INCLUIR,
      orderBy: { numero: 'asc' },
    });
    return lista.map(paraResposta);
  }

  async criar(usuario: UsuarioSessao, pedido: OsPedida) {
    const [contrato, unidade] = await Promise.all([
      pedido.contratoId
        ? this.prisma.contrato
            .findUnique({ where: { id: pedido.contratoId } })
            .catch(nenhum)
        : null,
      pedido.unidadeId
        ? this.prisma.unidade
            .findUnique({ where: { id: pedido.unidadeId } })
            .catch(nenhum)
        : null,
    ]);
    if (!contrato) throw new BadRequestException('Contrato não encontrado.');
    if (!unidade) throw new BadRequestException('Unidade não encontrada.');
    await this.exigirGestao(usuario, unidade.id);

    const idsPessoas = [...new Set(pedido.itens.flatMap((i) => i.pessoaIds))];
    const pessoas = idsPessoas.length
      ? await this.prisma.pessoa
          .findMany({ where: { id: { in: idsPessoas } } })
          .catch(() => [])
      : [];
    const errosAlocacao = new Set<string>();
    for (const id of idsPessoas) {
      const p = pessoas.find((x) => x.id === id);
      if (!p) errosAlocacao.add('Profissional não encontrado.');
      else
        validarAlocacao(p, contrato.fornecedorId).forEach((e) =>
          errosAlocacao.add(e),
        );
    }

    try {
      const criada = await this.prisma.$transaction(async (tx) => {
        // OS-07: trava os itens do contrato para duas OS não passarem juntas do disponível.
        await tx.$queryRaw`SELECT id FROM itens_contrato WHERE contrato_id = ${contrato.id}::uuid FOR UPDATE`;
        const itensContrato = await tx.itemContrato.findMany({
          where: { contratoId: contrato.id },
          include: { itensOs: { select: { quantidadeMinutos: true } } },
        });
        recusarSeHouver([
          ...validarOs(pedido, {
            inicio: dataIso(contrato.inicio),
            fim: dataIso(contrato.fim),
            itens: itensContrato.map((i) => ({
              id: i.id,
              descricao: i.descricao,
              ehGrupo: i.ehGrupo,
              quantidadeMinutos: i.quantidadeMinutos ?? 0,
              reservadoMinutos: i.itensOs.reduce(
                (s, x) => s + x.quantidadeMinutos,
                0,
              ),
            })),
          }),
          ...errosAlocacao,
        ]);
        return tx.ordemServico.create({
          data: {
            numero: pedido.numero.trim(),
            descricao: pedido.descricao.trim(),
            processoSei: pedido.processoSei,
            contratoId: contrato.id,
            unidadeId: unidade.id,
            inicio: dataBanco(pedido.inicio),
            fim: dataBanco(pedido.fim),
            itens: {
              create: pedido.itens.map((i) => {
                const ic = itensContrato.find((x) => x.id === i.itemContratoId);
                return {
                  itemContratoId: i.itemContratoId,
                  quantidadeMinutos: i.quantidadeMinutos,
                  // OS-07: copia o valor da hora do contrato no momento da abertura.
                  valorHora: ic?.valorHora ?? 0,
                  alocacoes: {
                    create: [...new Set(i.pessoaIds)].map((pessoaId) => ({
                      pessoaId,
                    })),
                  },
                };
              }),
            },
          },
          include: INCLUIR,
        });
      });
      return paraResposta(criada);
    } catch (e) {
      seDuplicado(e, 'Já existe OS com este número.');
    }
  }

  async mudarStatus(usuario: UsuarioSessao, osId: string, status: string) {
    const os = await this.buscar(osId);
    await this.exigirGestao(usuario, os.unidadeId);
    const para = status as StatusOs;
    if (!podeMudarStatus(os.status, para)) {
      throw new BadRequestException(
        `Mudança de status não permitida: de ${os.status} para ${status || '(vazio)'}.`,
      );
    }
    const atualizada = await this.prisma.ordemServico.update({
      where: { id: os.id },
      data: { status: para },
      include: INCLUIR,
    });
    return paraResposta(atualizada);
  }

  async alocar(
    usuario: UsuarioSessao,
    osId: string,
    itemId: string,
    pessoaId: string,
  ) {
    const os = await this.buscar(osId);
    await this.exigirGestao(usuario, os.unidadeId);
    if (!podeAlocarNoStatus(os.status)) {
      throw new BadRequestException('OS encerrada não recebe alocação.');
    }
    if (!os.itens.some((i) => i.id === itemId)) {
      throw new NotFoundException('Perfil não encontrado nesta OS.');
    }
    const contrato = await this.prisma.contrato.findUniqueOrThrow({
      where: { id: os.contratoId },
    });
    const pessoa = pessoaId
      ? await this.prisma.pessoa
          .findUnique({ where: { id: pessoaId } })
          .catch(nenhum)
      : null;
    if (!pessoa) throw new BadRequestException('Profissional não encontrado.');
    recusarSeHouver(validarAlocacao(pessoa, contrato.fornecedorId));
    try {
      await this.prisma.alocacao.create({
        data: { itemOsId: itemId, pessoaId },
      });
    } catch (e) {
      seDuplicado(e, 'Profissional já alocado neste perfil.');
    }
    return paraResposta(await this.buscar(osId));
  }

  /** P4: tira o profissional do perfil; bloqueia se houver apontamento aguardando validação. */
  async desalocar(
    usuario: UsuarioSessao,
    osId: string,
    itemId: string,
    pessoaId: string,
  ) {
    const os = await this.buscar(osId);
    await this.exigirGestao(usuario, os.unidadeId);
    const alocacao = await this.prisma.alocacao
      .findFirst({
        where: { itemOsId: itemId, pessoaId, itemOs: { ordemServicoId: osId } },
        include: { pessoa: { select: { nome: true } } },
      })
      .catch(nenhum);
    if (!alocacao) {
      throw new NotFoundException(
        'Profissional não está alocado neste perfil.',
      );
    }
    const pendentes = await this.prisma.apontamento.count({
      where: { itemOsId: itemId, pessoaId, status: 'ENVIADO' },
    });
    const motivo = motivoParaNaoDesalocar(
      os.status,
      pendentes,
      alocacao.pessoa.nome,
    );
    if (motivo) throw new BadRequestException(motivo);
    await this.prisma.alocacao.delete({ where: { id: alocacao.id } });
    return paraResposta(await this.buscar(osId));
  }

  private async buscar(id: string): Promise<OsCompleta> {
    const os = await this.prisma.ordemServico
      .findUnique({ where: { id }, include: INCLUIR })
      .catch(nenhum);
    if (!os) throw new NotFoundException('OS não encontrada.');
    return os;
  }

  /** AC-05: admin gerencia todas; gestor, só a árvore da própria unidade. */
  private async exigirGestao(usuario: UsuarioSessao, unidadeId: string) {
    if (usuario.perfis.includes('ADMIN')) return;
    const minha = usuario.unidade?.id;
    if (
      usuario.perfis.includes('GESTOR') &&
      minha &&
      unidadeNaArvore(minha, unidadeId, await this.unidades())
    ) {
      return;
    }
    throw new ForbiddenException(
      'Você só gerencia OS da sua unidade e das unidades abaixo dela.',
    );
  }

  private async visiveis(
    usuario: UsuarioSessao,
  ): Promise<Prisma.OrdemServicoWhereInput> {
    if (usuario.perfis.includes('ADMIN')) return {};
    const ou: Prisma.OrdemServicoWhereInput[] = [];
    if (usuario.perfis.includes('GESTOR') && usuario.unidade) {
      const minha = usuario.unidade.id;
      const unidades = await this.unidades();
      const arvore = unidades
        .filter((u) => unidadeNaArvore(minha, u.id, unidades))
        .map((u) => u.id);
      ou.push({ unidadeId: { in: arvore } });
    }
    if (usuario.perfis.includes('ATE')) {
      ou.push({
        itens: { some: { alocacoes: { some: { pessoaId: usuario.id } } } },
      });
    }
    return ou.length ? { OR: ou } : { id: { in: [] } };
  }

  private unidades() {
    return this.prisma.unidade.findMany({ select: { id: true, paiId: true } });
  }
}

function paraResposta(os: OsCompleta) {
  const percentual = percentualEfetivo(os.contrato.percentualHoraExtra);
  const itens = os.itens.map((i) => ({
    id: i.id,
    itemContratoId: i.itemContratoId,
    descricao: i.itemContrato.descricao,
    quantidadeMinutos: i.quantidadeMinutos,
    valorHora: i.valorHora.toFixed(2),
    ...saldoDoItem(i.quantidadeMinutos, i.apontamentos, percentual),
    alocados: i.alocacoes.map((a) => a.pessoa),
  }));
  const somar = (f: (i: (typeof itens)[number]) => number) =>
    itens.reduce((s, i) => s + f(i), 0);
  const centavos = somar((i) =>
    Math.round((i.quantidadeMinutos * paraCentavos(i.valorHora)) / 60),
  );
  return {
    id: os.id,
    numero: os.numero,
    descricao: os.descricao,
    processoSei: os.processoSei,
    status: os.status,
    inicio: dataIso(os.inicio),
    fim: dataIso(os.fim),
    unidade: os.unidade,
    contrato: {
      id: os.contrato.id,
      numero: os.contrato.numero,
      fornecedor: os.contrato.fornecedor,
    },
    capacidadeMinutos: somar((i) => i.quantidadeMinutos),
    consumidoMinutos: somar((i) => i.consumidoMinutos),
    saldoMinutos: somar((i) => i.saldoMinutos),
    valorTotal: deCentavos(centavos),
    itens,
  };
}
