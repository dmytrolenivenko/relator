import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { DeputyActivity, SharedActivity } from './models/deputy-activity.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from './provenance/provenance.service';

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
      tap(file => this.provenance.register(file.sources))
    );
  }
}
