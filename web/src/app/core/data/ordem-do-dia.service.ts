import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { OrdemDoDiaFile } from '../models/ordem-do-dia.models';
import { ProvenanceService } from '../provenance/provenance.service';

/**
 * The next plenary sittings (ordem-do-dia.json, tools/ordem-do-dia.mjs). One block on the home: a missing file means no block,
 * never the site-wide load error. null = not available.
 */
@Injectable({ providedIn: 'root' })
export class OrdemDoDiaService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  readonly file$: Observable<OrdemDoDiaFile | null> = this.http.get<OrdemDoDiaFile>('data/ordem-do-dia.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
