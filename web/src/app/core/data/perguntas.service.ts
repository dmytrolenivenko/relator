import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';
import type { MiniFile } from '../../features/vota-tu/mini-rules';

/**
 * The questions of «Questionário · 10 perguntas» (ia/perguntas.json, written by `node tools/perguntas/queue.cjs publish` before the build, git-ignored like
 * ia/explicacoes.json). Loaded once, the first time that game opens. A missing file is no questions (the game says so), never an error: null.
 */
@Injectable({ providedIn: 'root' })
export class PerguntasService {
  private readonly http = inject(HttpClient);
  readonly optional$: Observable<MiniFile | null> = this.http.get<MiniFile>('ia/perguntas.json').pipe(
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
}
