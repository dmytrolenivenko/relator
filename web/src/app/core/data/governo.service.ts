import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { GovernoFile } from '../models/governo.models';
import { ProvenanceService } from '../provenance/provenance.service';
import { LoadErrorService } from './load-error.service';

/** The Government in office (data/governo.json, tools/governo.mjs): /governo, /ministro/:slug and the Parlamento hub card. */
@Injectable({ providedIn: 'root' })
export class GovernoService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  private readonly raw$: Observable<GovernoFile> = this.http.get<GovernoFile>('data/governo.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
  /** For the screens that are about it: a failed load shows the shell's banner. */
  readonly file$: Observable<GovernoFile> = this.raw$.pipe(this.loadError.catch());
  /** For the hub card: no file, no card number (never an error banner on the landing page). */
  readonly optional$: Observable<GovernoFile | null> = this.raw$.pipe(catchError(() => of(null)));
}
