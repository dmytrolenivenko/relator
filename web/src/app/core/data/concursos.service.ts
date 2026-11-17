import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { ConcursosFile } from '../models/concursos.models';
import { ProvenanceService } from '../provenance/provenance.service';

/**
 * Loads the open tenders (tools/concursos.mjs) for Oportunidades. A missing or broken file is null: the section says so and the rest
 * of the screen stands, as with the files of DerivedService.
 */
@Injectable({ providedIn: 'root' })
export class ConcursosService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  readonly file$: Observable<ConcursosFile | null> = this.http.get<ConcursosFile>('data/concursos.json').pipe(
    tap(f => this.provenance.register(f.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
