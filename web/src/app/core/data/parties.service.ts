import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';
import { Party, PartiesFile } from '../models/party.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from '../provenance/provenance.service';

/**
 * Loads the party list produced by tools/parties.mjs.
 *
 * Static file, identical for every visitor. Its source receipts are handed to the
 * ProvenanceService so any "fonte" chip on the page can show them.
 */
@Injectable({ providedIn: 'root' })
export class PartiesService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  readonly file$: Observable<PartiesFile> = this.http.get<PartiesFile>('data/parties.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  getParty(slug: string): Observable<Party | undefined> {
    return this.file$.pipe(map(file => file.parties.find(p => p.slug === slug)));
  }
}
