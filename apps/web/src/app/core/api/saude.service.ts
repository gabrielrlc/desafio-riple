import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface StatusApi {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

@Injectable({ providedIn: 'root' })
export class SaudeService {
  private readonly http = inject(HttpClient);

  verificar(): Observable<StatusApi> {
    return this.http.get<StatusApi>('/api/health');
  }
}
