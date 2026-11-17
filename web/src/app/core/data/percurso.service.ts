import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { PercursoFile } from '../models/activity.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from '../provenance/provenance.service';

/** Loads every phase of every initiative (tools/votes.mjs, percurso.json): the initiative and vote pages, and the opened row of the lists. */
@Injectable({ providedIn: 'root' })
export class PercursoService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  readonly file$: Observable<PercursoFile> = this.http.get<PercursoFile>('data/percurso.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  /** The same file for a part of the page that can do without it (the mini timeline of an opened row): a failure is null, not the site-wide load error. */
  readonly optional$: Observable<PercursoFile | null> = this.http.get<PercursoFile>('data/percurso.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
