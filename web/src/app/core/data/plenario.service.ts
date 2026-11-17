import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { PlenarioFile } from '../models/plenario.models';
import { ProvenanceService } from '../provenance/provenance.service';

/**
 * Motions, the Government programme, interpelações and elections to outside bodies (plenario.json, tools/influence.mjs).
 * One block among others on /votacoes: a missing file means no block, never the site-wide load error. null = not available.
 */
@Injectable({ providedIn: 'root' })
export class PlenarioService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  readonly file$: Observable<PlenarioFile | null> = this.http.get<PlenarioFile>('data/plenario.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
