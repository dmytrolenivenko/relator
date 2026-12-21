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

  /**
   * id → simple title of every law that has a package (ia/titulos.json, ~100 KB, written by publish): what a closed list row shows instead of
   * the official title. Loaded once, the first time a list draws a row; {} when the file is missing (the rows keep the official title).
   */
  readonly titles$: Observable<Record<string, string>> = this.http.get<Record<string, string>>('ia/titulos.json').pipe(
    catchError(() => of({})),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  /**
   * id → card text of every law that has a package (ia/cartas.json, ~90 KB gzipped, written by publish): the games load it before the first card,
   * so a card leads with its sentence at once instead of the official title while the package is on its way. {} when the file is missing.
   */
  readonly cards$: Observable<Record<string, string>> = this.http.get<Record<string, string>>('ia/cartas.json').pipe(
    catchError(() => of({})),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  private readonly all$: Observable<ExplicacoesFile | null> = this.http.get<ExplicacoesFile>('ia/explicacoes.json').pipe(
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
