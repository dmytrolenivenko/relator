import { Injectable, signal } from '@angular/core';

/** When the current page's official files were last checked (set by its vp-checked); shown in the line at the top of every page. */
@Injectable({ providedIn: 'root' })
export class PageCheckedService {
  readonly at = signal<string | null>(null);
}
