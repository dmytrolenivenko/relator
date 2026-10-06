import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';
import { DeputyActivity, SharedActivity } from './models/deputy-activity.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from './provenance/provenance.service';

// A record with nothing but our own "kind" label: the official file's empty entries. The pipeline drops them
// (rule in the receipts); this keeps data built before that rule from showing them as activity.
const isEmpty = (r: object) => Object.entries(r).every(([k, v]) => k === 'kind' || v === null || v === 'null');

/** One deputy's activity (deputados/<id>.json) plus the initiatives and questions shared by all (shared.json). */
@Injectable({ providedIn: 'root' })
export class DeputyActivityService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  readonly shared$: Observable<SharedActivity> = this.http.get<SharedActivity>('data/deputados/shared.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  get(id: string): Observable<DeputyActivity> {
    return this.http.get<DeputyActivity>(`data/deputados/${encodeURIComponent(id)}.json`).pipe(
      tap(file => this.provenance.register(file.sources)),
      map(file => ({ ...file, speeches: file.speeches.filter(r => !isEmpty(r)), hearings: file.hearings.filter(r => !isEmpty(r)) }))
    );
  }
}
