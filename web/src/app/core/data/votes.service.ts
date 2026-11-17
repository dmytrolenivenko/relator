import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { VotesFile } from '../models/vote.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from '../provenance/provenance.service';

/** Loads every first-reading vote produced by tools/votes.mjs. Static, same for every visitor. */
@Injectable({ providedIn: 'root' })
export class VotesService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  readonly file$: Observable<VotesFile> = this.http.get<VotesFile>('data/votes.json').pipe(
    tap(file => {
      this.provenance.register(file.sources);
      // The stage rule is written once in the file; each vote's stage points to it (its receipt).
      if (file.stageSrc) for (const v of file.votes) if (v.stage) v.stage.src = file.stageSrc;
    }),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
