import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { CofreFile } from '../models/cofre.models';
import { ProvenanceService } from '../provenance/provenance.service';

/** The public party dossier (cofre.json, dossie/tools/cofre/publico.mjs). A missing file means no dossier block. null = not available. */
@Injectable({ providedIn: 'root' })
export class CofreService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);

  readonly file$: Observable<CofreFile | null> = this.http.get<CofreFile>('data/cofre.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
