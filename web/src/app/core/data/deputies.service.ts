import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { DeputiesFile } from '../models/deputy.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from '../provenance/provenance.service';

/** Loads every current deputy with the official biography (tools/parties.mjs → deputies.json). */
@Injectable({ providedIn: 'root' })
export class DeputiesService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  readonly file$: Observable<DeputiesFile> = this.http.get<DeputiesFile>('data/deputies.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
