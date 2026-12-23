import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Perfil } from '../acesso/menu';

/** Tipos do contrato da API do módulo 2 (docs/specs/02-cadastros.md). */

/** Dinheiro vem e vai como texto com 2 casas ("100.00"). */
export type Dinheiro = string;
/** Datas em AAAA-MM-DD. */
export type DataIso = string;

export interface Fornecedor {
  id: string;
  razaoSocial: string;
  cnpj: string;
  ativo: boolean;
}

export interface NovoFornecedor {
  razaoSocial: string;
  cnpj: string;
}

export interface ItemContrato {
  id: string;
  descricao: string;
  quantidadeMinutos: number;
  valorHora: Dinheiro;
  reservadoMinutos: number;
  disponivelMinutos: number;
}

export interface Contrato {
  id: string;
  numero: string;
  objeto: string;
  fornecedor: { id: string; razaoSocial: string };
  inicio: DataIso;
  fim: DataIso;
  percentualHoraExtra: number | null;
  percentualEfetivo: number;
  ativo: boolean;
  capacidadeMinutos: number;
  valorTotal: Dinheiro;
  itens: ItemContrato[];
}

export interface NovoItemContrato {
  descricao: string;
  quantidadeMinutos: number;
  valorHora: Dinheiro;
}

export interface NovoContrato {
  numero: string;
  objeto: string;
  fornecedorId: string;
  inicio: DataIso;
  fim: DataIso;
  /** Vazio (null) vale o padrão de 150%. */
  percentualHoraExtra?: number | null;
  itens: NovoItemContrato[];
}

export interface Unidade {
  id: string;
  nome: string;
  sigla: string;
}

export interface Pessoa {
  id: string;
  nome: string;
  email: string;
  cpf: string;
  perfis: Perfil[];
  ativo: boolean;
  unidade: Unidade | null;
  fornecedor: { id: string; razaoSocial: string } | null;
}

export interface NovaPessoa {
  nome: string;
  email: string;
  cpf: string;
  senha: string;
  perfis: Perfil[];
  unidadeId?: string;
  fornecedorId?: string;
}

/** C1: o que se edita numa pessoa. CPF e senha não mudam. */
export type PessoaEditada = Omit<NovaPessoa, 'cpf' | 'senha'>;

@Injectable({ providedIn: 'root' })
export class CadastrosService {
  private readonly http = inject(HttpClient);

  listarFornecedores(): Observable<Fornecedor[]> {
    return this.http.get<Fornecedor[]>('/api/fornecedores');
  }

  criarFornecedor(dados: NovoFornecedor): Observable<Fornecedor> {
    return this.http.post<Fornecedor>('/api/fornecedores', dados);
  }

  listarContratos(): Observable<Contrato[]> {
    return this.http.get<Contrato[]>('/api/contratos');
  }

  criarContrato(dados: NovoContrato): Observable<Contrato> {
    return this.http.post<Contrato>('/api/contratos', dados);
  }

  listarPessoas(): Observable<Pessoa[]> {
    return this.http.get<Pessoa[]>('/api/pessoas');
  }

  criarPessoa(dados: NovaPessoa): Observable<Pessoa> {
    return this.http.post<Pessoa>('/api/pessoas', dados);
  }

  editarPessoa(id: string, dados: PessoaEditada): Observable<Pessoa> {
    return this.http.put<Pessoa>(`/api/pessoas/${id}`, dados);
  }

  mudarSituacaoPessoa(id: string, ativo: boolean): Observable<Pessoa> {
    return this.http.patch<Pessoa>(`/api/pessoas/${id}/situacao`, { ativo });
  }

  listarUnidades(): Observable<Unidade[]> {
    return this.http.get<Unidade[]>('/api/unidades');
  }
}
