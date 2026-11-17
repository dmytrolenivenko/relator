import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { AnswerDocsFile, AnswersFile, DeputyActivity, DeputyCounts, QuestionDocsFile, SharedActivity } from '../models/deputy-activity.models';
import { LoadErrorService } from './load-error.service';
import { ProvenanceService } from '../provenance/provenance.service';

// A record with nothing but our own "kind" label: the official file's empty entries. The pipeline drops them
// (rule in the receipts); this keeps data built before that rule from showing them as activity.
const isEmpty = (r: object) => Object.entries(r).every(([k, v]) => k === 'kind' || v === null || v === 'null');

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

  /** One count per deputy and list (deputados/counts.json): the /deputados ranking, without loading every page. */
  readonly counts$: Observable<DeputyCounts> = this.http.get<DeputyCounts>('data/deputados/counts.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    this.loadError.catch(),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  /** How each recipient answered (deputados/respostas.json). Optional: absent → null, no load error. */
  readonly answers$: Observable<AnswersFile | null> = this.http.get<AnswersFile>('data/deputados/respostas.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  /** The answers' documents (deputados/respostas-documentos.json), asked for only when a question list opens. Absent → null. */
  readonly answerDocs$: Observable<AnswerDocsFile | null> = this.http.get<AnswerDocsFile>('data/deputados/respostas-documentos.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  /** Each question's official document link (deputados/perguntas-documentos.json), asked for only when a question list opens. Absent → null. */
  readonly questionDocs$: Observable<QuestionDocsFile | null> = this.http.get<QuestionDocsFile>('data/deputados/perguntas-documentos.json').pipe(
    tap(file => this.provenance.register(file.sources)),
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  get(id: string): Observable<DeputyActivity> {
    return this.http.get<DeputyActivity>(`data/deputados/${encodeURIComponent(id)}.json`).pipe(
      tap(file => this.provenance.register(file.sources)),
      map(file => ({ ...file, speeches: file.speeches.filter(r => !isEmpty(r)), hearings: file.hearings.filter(r => !isEmpty(r)) }))
    );
  }
}
