import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { BudgetFile } from '../models/budget.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from '../provenance/provenance.service';

/** Loads each State Budget's money and how each group voted it (tools/budget.mjs). */
@Injectable({ providedIn: 'root' })
export class BudgetService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly loadError = inject(LoadErrorService);

  readonly file$: Observable<BudgetFile> = this.http.get<BudgetFile>('data/budget.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
