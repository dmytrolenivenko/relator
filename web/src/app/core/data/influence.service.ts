import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';
import { EuRegisterFile, InfluenceFile } from '../models/influence.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from '../provenance/provenance.service';

/** Loads the Influência files: Parliament's hearings, audiences, opinions and consultations, and the EU register. */
@Injectable({ providedIn: 'root' })
export class InfluenceService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  /** One request, shared by both views below. */
  private readonly raw$: Observable<InfluenceFile> = this.http.get<InfluenceFile>('data/influencia.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  readonly file$: Observable<InfluenceFile> = this.raw$.pipe(this.loadError.catch());

  /**
   * For pages where Influência is one block among others (an initiative's page): a missing file means no block, never the
   * site-wide load error. null = not available.
   */
  readonly optional$: Observable<InfluenceFile | null> = this.raw$.pipe(catchError(() => of(null)));

  readonly eu$: Observable<EuRegisterFile> = this.http.get<EuRegisterFile>('data/registo-ue.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
