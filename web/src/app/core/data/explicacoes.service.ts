import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';
import { ExplicacoesFile } from '../models/explicacoes.models';

/**
 * Loads the law explanations (ia/explicacoes.json, tools/explicacoes.mjs publish). Same pattern as ResumosService: the shard holding one
 * initiative, `ia/explicacoes/<NN>.json` (NN = id % 64, tools/slices.mjs in the web build), and the whole file on the dev server, which has
 * no shards. A missing file is no explanation (the summary shows), never an error. null = not available.
 */
@Injectable({ providedIn: 'root' })
export class ExplicacoesService {
  private readonly http = inject(HttpClient);
  private readonly shards = new Map<string, Observable<ExplicacoesFile | null>>();

  for$(iniId: string): Observable<ExplicacoesFile | null> {
    const n = Number(iniId);
    if (!iniId || !Number.isFinite(n)) return of(null);
    const key = String(n % 64).padStart(2, '0');
    let shard = this.shards.get(key);
    if (!shard) {
      shard = this.http.get<ExplicacoesFile>(`ia/explicacoes/${key}.json`).pipe(
        catchError(() => this.all$),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.shards.set(key, shard);
    }
    return shard;
  }

  private readonly all$: Observable<ExplicacoesFile | null> = this.http.get<ExplicacoesFile>('ia/explicacoes.json').pipe(
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
