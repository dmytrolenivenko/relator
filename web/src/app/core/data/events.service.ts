import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, shareReplay, switchMap } from 'rxjs';
import { EventDay, EventIndex, daysToLoad } from '../reader/follow-rules';

/**
 * Loads the day's events of «Seguir» (tools/events.mjs: data/events/index.json and one data/events/<day>.json per day with a change,
 * the last 90 days). Only /seguir reads them, and only when something other than a company or body is followed. A missing file is no
 * events, never an error: before the first daily run with the step there is no folder.
 */
@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, Observable<EventDay | null>>();

  readonly index$: Observable<EventIndex | null> = this.http.get<EventIndex>('data/events/index.json').pipe(
    catchError(() => of(null)),
    shareReplay({ bufferSize: 1, refCount: false })
  );

  day$(day: string): Observable<EventDay | null> {
    let o = this.cache.get(day);
    if (!o) {
      o = this.http.get<EventDay>(`data/events/${day}.json`).pipe(catchError(() => of(null)), shareReplay({ bufferSize: 1, refCount: false }));
      this.cache.set(day, o);
    }
    return o;
  }

  /** The day files of the last `within` days (by the index), newest first; the missing ones left out. */
  recent$(today: string, within = 30): Observable<EventDay[]> {
    return this.index$.pipe(
      switchMap(ix => { const days = daysToLoad(ix, today, within); return days.length ? forkJoin(days.map(d => this.day$(d))) : of([]); }),
      map(list => list.filter((d): d is EventDay => !!d))
    );
  }
}
