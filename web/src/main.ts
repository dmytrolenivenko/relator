import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));

// The browser's install prompt, kept for the Vota tu result's quiet "Guardar o Vota tu no telemóvel" link (nothing is stored or sent).
window.addEventListener('beforeinstallprompt', e => { (window as unknown as { __vtInstall?: unknown }).__vtInstall = e; });
