import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { ResumosFile } from './models/resumos.models';
import { ProvenanceService } from './provenance/provenance.service';

/**
 * Loads the AI summaries of law texts (tools/resumos.mjs, resumos.json): only the initiative and vote pages read it. One block
 * among others there, so a missing file means no block, never the site-wide load error. null = not available.
 */
@Injectable({ providedIn: 'root' })
export class ResumosService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  readonly optional$: Observable<ResumosFile | null> = this.http.get<ResumosFile>('data/resumos.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
