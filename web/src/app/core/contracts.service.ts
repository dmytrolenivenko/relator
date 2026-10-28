import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { ContractsIndex, ContractsYear } from './models/contracts.models';
import { ProvenanceService } from './provenance/provenance.service';

/** Loads the Portal BASE contract totals (tools/contracts.mjs), one small file per year, each once. */
@Injectable({ providedIn: 'root' })
export class ContractsService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly cache = new Map<number, Observable<ContractsYear | null>>();

  /** Years that have a file; empty if the index is missing (the section then says so, the page still works). */
  readonly years$: Observable<number[]> = this.http.get<ContractsIndex>('data/contratos/index.json').pipe(
    map(i => i.years), catchError(() => of([])), shareReplay({ bufferSize: 1, refCount: false })
  );

  year$(year: number): Observable<ContractsYear | null> {
    if (!this.cache.has(year)) {
      this.cache.set(year, this.http.get<ContractsYear>(`data/contratos/${year}.json`).pipe(
        tap(f => this.provenance.register(f.sources)),
        catchError(() => of(null)),
        shareReplay({ bufferSize: 1, refCount: false })
      ));
    }
    return this.cache.get(year)!;
  }
}
