import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DataIso } from './cadastros.service';

/** Tipos do contrato da API dos módulos 6 e 7 (docs/specs/06 e 07). */

export type StatusPeriodo = 'ABERTO' | 'FECHADO';

export interface Periodo {
  id: string;
  nome: string;
  inicio: DataIso;
  fim: DataIso;
  status: StatusPeriodo;
}

export interface ResumoPeriodo extends Periodo {
  validados: number;
  pendentes: number;
  minutos: number;
  /** Por que o período aberto ainda não fecha; null quando pode fechar. */
  bloqueio: string | null;
}

export interface NovoPeriodo {
  nome: string;
  inicio: DataIso;
  fim: DataIso;
}

export interface LinhaFaturamento {
  pessoa: { id: string; nome: string };
  perfil: string;
  os: { id: string; numero: string };
  itemOsId: string;
  minutosRegulares: number;
  minutosBanco: number;
  minutosExtra: number;
  minutosFaturaveis: number;
  valorHora: string;
  valor: string;
}

export interface Faturamento {
  periodo: Periodo;
  linhas: LinhaFaturamento[];
  minutos: number;
  profissionais: number;
  valor: string;
}

@Injectable({ providedIn: 'root' })
export class PeriodosService {
  private readonly http = inject(HttpClient);

  listar(): Observable<ResumoPeriodo[]> {
    return this.http.get<ResumoPeriodo[]>('/api/periodos');
  }

  criar(dados: NovoPeriodo): Observable<ResumoPeriodo> {
    return this.http.post<ResumoPeriodo>('/api/periodos', dados);
  }

  fechar(id: string): Observable<ResumoPeriodo> {
    return this.http.post<ResumoPeriodo>(`/api/periodos/${id}/fechar`, {});
  }

  reabrir(id: string): Observable<ResumoPeriodo> {
    return this.http.post<ResumoPeriodo>(`/api/periodos/${id}/reabrir`, {});
  }

  periodosDoFaturamento(): Observable<Periodo[]> {
    return this.http.get<Periodo[]>('/api/faturamento/periodos');
  }

  faturamento(id: string): Observable<Faturamento> {
    return this.http.get<Faturamento>(`/api/faturamento/${id}`);
  }
}
