import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DataIso } from './cadastros.service';

/** Tipos do contrato da API do módulo 4 (docs/specs/04-apontamento.md). */

/** Horário em HH:MM. */
export type Hora = string;

export type StatusApontamento = 'ENVIADO' | 'VALIDADO' | 'REJEITADO';

/** Perfil de uma OS ativa em que a pessoa está alocada. */
export interface OpcaoApontamento {
  itemOsId: string;
  os: { id: string; numero: string };
  perfil: string;
  inicio: DataIso;
  fim: DataIso;
  /** Percentual da hora extra do contrato (150 se o contrato não define). */
  percentualExtra: number;
  saldoMinutos: number;
}

export interface Apontamento {
  id: string;
  data: DataIso;
  itemOsId: string;
  os: { id: string; numero: string };
  perfil: string;
  entrada: Hora;
  saida: Hora;
  descricao: string;
  status: StatusApontamento;
  motivoRejeicao: string | null;
  /** Tempo sempre em minutos inteiros. */
  minutosAlmoco: number;
  minutosTrabalhados: number;
  minutosRegulares: number;
  minutosBanco: number;
  minutosExtra: number;
  /** Só existe depois da validação. */
  minutosFaturaveis: number | null;
}

export interface NovoApontamento {
  itemOsId: string;
  data: DataIso;
  entrada: Hora;
  saida: Hora;
  descricao: string;
}

@Injectable({ providedIn: 'root' })
export class ApontamentoService {
  private readonly http = inject(HttpClient);

  opcoes(): Observable<OpcaoApontamento[]> {
    return this.http.get<OpcaoApontamento[]>('/api/apontamentos/opcoes');
  }

  listar(): Observable<Apontamento[]> {
    return this.http.get<Apontamento[]>('/api/apontamentos');
  }

  criar(dados: NovoApontamento): Observable<Apontamento> {
    return this.http.post<Apontamento>('/api/apontamentos', dados);
  }

  /** D10: corrige e reenvia o apontamento devolvido. */
  corrigir(id: string, dados: NovoApontamento): Observable<Apontamento> {
    return this.http.put<Apontamento>(`/api/apontamentos/${encodeURIComponent(id)}`, dados);
  }
}
