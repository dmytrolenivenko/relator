import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { AmendmentsFile } from './models/amendments.models';
import { ProvenanceService } from './provenance/provenance.service';

/**
 * Loads the State Budget amendments by party (tools/amendments.mjs). An optional section of /orcamento: a missing file
 * (a run that never built it) shows no section rather than the page's load error.
 */
@Injectable({ providedIn: 'root' })
export class AmendmentsService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  readonly file$: Observable<AmendmentsFile | null> = this.http.get<AmendmentsFile>('data/orcamento-alteracoes.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
