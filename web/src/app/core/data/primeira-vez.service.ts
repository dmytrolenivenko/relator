import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { Source } from '../models/party.models';
import { ProvenanceService } from '../provenance/provenance.service';

/**
 * Loads the first-vote questions and facts (tools/primeira-vez.mjs, primeira-vez.json): only «Posso votar?» in Vota tu reads it,
 * and only when it opens. The file is unvalidated here (vota-tu/primeira.ts reads it); a missing file is null, never the site-wide load error.
 */
@Injectable({ providedIn: 'root' })
export class PrimeiraVezService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  readonly optional$: Observable<unknown | null> = this.http.get<{ sources?: Source[] }>('data/primeira-vez.json').pipe(
    tap(file => { if (Array.isArray(file?.sources)) this.provenance.register(file.sources); }),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
