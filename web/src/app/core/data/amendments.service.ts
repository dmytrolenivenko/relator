import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { AmendmentsFile, AmendmentsYearFile } from '../models/amendments.models';
import { ProvenanceService } from '../provenance/provenance.service';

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

  private readonly years = new Map<string, Observable<AmendmentsYearFile | null>>();
  /**
   * One year's amendments not approved (`others.file` of the main file, ~2 MB): fetched only when a reader opens the list, once.
   * A missing or broken file gives null, and the list shows the approved ones only, as before.
   */
  others(file: string): Observable<AmendmentsYearFile | null> {
    if (!/^orcamento-alteracoes\/\d{4}\.json$/.test(file)) return of(null);
    let o = this.years.get(file);
    if (!o) {
      o = this.http.get<AmendmentsYearFile>(`data/${file}`).pipe(
        tap(f => this.provenance.register(f.sources)),
        catchError(() => of(null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.years.set(file, o);
    }
    return o;
  }
}
