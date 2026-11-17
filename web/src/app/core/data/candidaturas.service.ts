import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';
import type { CandidaturasFile } from '../../features/vota-tu/candidaturas';

/**
 * Loads the candidacies of the last election (tools/candidaturas.mjs, candidaturas.json): which lists were on the ballot and which parliamentary
 * groups each one became (AD = PSD + CDS-PP). Only Vota tu reads it. A missing file is null: the games then count every group as its own candidacy.
 */
@Injectable({ providedIn: 'root' })
export class CandidaturasService {
  private readonly http = inject(HttpClient);

  readonly optional$: Observable<CandidaturasFile | null> = this.http.get<CandidaturasFile>('data/candidaturas.json').pipe(
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
