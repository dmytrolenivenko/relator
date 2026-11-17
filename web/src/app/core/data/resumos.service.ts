import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { ResumosFile } from '../models/resumos.models';
import { ProvenanceService } from '../provenance/provenance.service';

/**
 * Loads the AI summaries of law texts (tools/resumos.mjs, resumos.json): only the initiative and vote pages read it. One block
 * among others there, so a missing file means no block, never the site-wide load error. null = not available.
 */
@Injectable({ providedIn: 'root' })
export class ResumosService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  private readonly shards = new Map<string, Observable<ResumosFile | null>>();

  /**
   * The file holding one initiative: its shard `data/resumos/<NN>.json` (NN = id % 64, written by tools/slices.mjs in the web build),
   * a few KB instead of the whole 6 MB. The dev server has no shards, so a failed shard falls back to the full file. Same shape
   * as `optional$`, so `resumoSentences` and the templates do not change.
   */
  for$(iniId: string): Observable<ResumosFile | null> {
    const n = Number(iniId);
    if (!iniId || !Number.isFinite(n)) return of(null);
    const key = String(n % 64).padStart(2, '0');
    let shard = this.shards.get(key);
    if (!shard) {
      shard = this.http.get<ResumosFile>(`data/resumos/${key}.json`).pipe(
        tap(file => this.provenance.register(file.sources)),
        catchError(() => this.optional$),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.shards.set(key, shard);
    }
    return shard;
  }

  readonly optional$: Observable<ResumosFile | null> = this.http.get<ResumosFile>('data/resumos.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
