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
    // Not 'top': that also jumps up on every filter written to the URL. AppComponent scrolls up when the page changes.
    // No page-change animation (View Transitions): a cross-fade made headings fade and blocked clicks until it ended. Pages just change.
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'disabled' })),
    provideHttpClient(),
    { provide: LOCALE_ID, useValue: 'pt' }
  ]
};
