import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DataIso, Dinheiro } from './cadastros.service';

/** Tipos do contrato da API do módulo 3 (docs/specs/03-ordem-servico.md). */

export type StatusOs = 'ATIVA' | 'SUSPENSA' | 'ENCERRADA';

export interface ItemOs {
  id: string;
  itemContratoId: string;
  descricao: string;
  /** Tempo sempre em minutos inteiros. */
  quantidadeMinutos: number;
  valorHora: Dinheiro;
  consumidoMinutos: number;
  saldoMinutos: number;
  alocados: { id: string; nome: string }[];
}

export interface OrdemServico {
  id: string;
  numero: string;
  descricao: string;
  processoSei: string | null;
  status: StatusOs;
  inicio: DataIso;
  fim: DataIso;
  unidade: { id: string; nome: string; sigla: string };
  contrato: { id: string; numero: string; fornecedor: { id: string; razaoSocial: string } };
  capacidadeMinutos: number;
  consumidoMinutos: number;
  saldoMinutos: number;
  valorTotal: Dinheiro;
  itens: ItemOs[];
}

export interface NovoItemOs {
  itemContratoId: string;
  quantidadeMinutos: number;
  pessoaIds?: string[];
}

export interface NovaOs {
  numero: string;
  descricao: string;
  processoSei?: string;
  contratoId: string;
  unidadeId: string;
  inicio: DataIso;
  fim: DataIso;
  itens: NovoItemOs[];
}

@Injectable({ providedIn: 'root' })
export class OsService {
  private readonly http = inject(HttpClient);

  listar(): Observable<OrdemServico[]> {
    return this.http.get<OrdemServico[]>('/api/os');
  }

  criar(dados: NovaOs): Observable<OrdemServico> {
    return this.http.post<OrdemServico>('/api/os', dados);
  }

  mudarStatus(osId: string, status: StatusOs): Observable<OrdemServico> {
    return this.http.patch<OrdemServico>(`/api/os/${encodeURIComponent(osId)}/status`, { status });
  }

  /** P4: tira o profissional do perfil da OS. */
  desalocar(osId: string, itemId: string, pessoaId: string): Observable<OrdemServico> {
    return this.http.delete<OrdemServico>(
      `/api/os/${encodeURIComponent(osId)}/itens/${encodeURIComponent(itemId)}/alocacoes/${encodeURIComponent(pessoaId)}`,
    );
  }

  alocar(osId: string, itemId: string, pessoaId: string): Observable<OrdemServico> {
    return this.http.post<OrdemServico>(
      `/api/os/${encodeURIComponent(osId)}/itens/${encodeURIComponent(itemId)}/alocacoes`,
      { pessoaId },
    );
  }
}
