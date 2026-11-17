import { registerLocaleData } from '@angular/common';
import localePtPT from '@angular/common/locales/pt-PT';
import { ApplicationConfig, LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';

// The pipes in the templates say 'pt': give that id the European Portuguese formats (pt alone is Brazil's).
registerLocaleData(localePtPT, 'pt');


export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Not 'top': that also jumps up on every filter written to the URL; nor the router's anchorScrolling: it tries once, before the
    // page's data has drawn the anchor. PageScroll (core/site/list-page.ts) does both: a new page starts at the top, Back lands where the
    // reader was, #lista lands on its element once it is there.
    // No page-change animation (View Transitions): a cross-fade made headings fade and blocked clicks until it ended. Pages just change.
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'disabled' })),
    provideHttpClient(),
    { provide: LOCALE_ID, useValue: 'pt' }
  ]
};
