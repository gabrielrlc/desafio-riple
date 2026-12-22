import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Apontamento, Hora } from './apontamento.service';
import { DataIso } from './cadastros.service';

/** Tipos do contrato da API do módulo 5 (docs/specs/05-aprovacao.md). */

export interface ApontamentoParaValidar extends Apontamento {
  pessoa: { id: string; nome: string };
  /** Percentual gravado (validado) ou o atual do contrato (pendente). */
  percentualExtra: number;
  /** Total a faturar: gravado no validado; previsto no pendente (D24). */
  minutosAFaturar: number;
}

export interface ListaValidacao {
  pendentes: ApontamentoParaValidar[];
  validados: ApontamentoParaValidar[];
}

export interface OpcaoAjuste {
  itemOsId: string;
  os: { id: string; numero: string };
  perfil: string;
}

export interface Ajuste {
  itemOsId: string;
  data: DataIso;
  entrada: Hora;
  saida: Hora;
  descricao: string;
  justificativa: string;
}

@Injectable({ providedIn: 'root' })
export class ValidacaoService {
  private readonly http = inject(HttpClient);

  listar(): Observable<ListaValidacao> {
    return this.http.get<ListaValidacao>('/api/validacao');
  }

  opcoes(id: string): Observable<OpcaoAjuste[]> {
    return this.http.get<OpcaoAjuste[]>(`/api/validacao/${id}/opcoes`);
  }

  validar(ids: string[]): Observable<Apontamento[]> {
    return this.http.post<Apontamento[]>('/api/validacao/validar', { ids });
  }

  recusar(id: string, motivo: string): Observable<Apontamento> {
    return this.http.post<Apontamento>(`/api/validacao/${id}/recusar`, { motivo });
  }

  desfazer(id: string): Observable<Apontamento> {
    return this.http.post<Apontamento>(`/api/validacao/${id}/desfazer`, {});
  }

  ajustar(id: string, dados: Ajuste): Observable<Apontamento> {
    return this.http.put<Apontamento>(`/api/validacao/${id}`, dados);
  }
}
