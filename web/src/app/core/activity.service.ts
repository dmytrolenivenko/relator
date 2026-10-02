import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { ActivityFile } from './models/activity.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from './provenance/provenance.service';

/** Loads what each group proposed and how it voted alongside the others (tools/votes.mjs). */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  readonly file$: Observable<ActivityFile> = this.http.get<ActivityFile>('data/activity.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
