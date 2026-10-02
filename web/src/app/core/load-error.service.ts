import { Injectable, signal } from '@angular/core';
import { EMPTY, MonoTypeOperatorFunction, catchError } from 'rxjs';

/**
 * Set when a data file fails to load. The app shell shows one message for it,
 * instead of every page waiting on "A carregar…" forever.
 */
@Injectable({ providedIn: 'root' })
export class LoadErrorService {
  readonly failed = signal(false);

  /** A failed load sets the flag and ends the stream without a value. */
  catch<T>(): MonoTypeOperatorFunction<T> {
    return catchError(() => {
      this.failed.set(true);
      return EMPTY;
    });
  }
}
