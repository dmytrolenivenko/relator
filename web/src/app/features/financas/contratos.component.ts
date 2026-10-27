import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { MunicipiosComponent } from '../municipios/municipios.component';
import { CategoriasComponent } from './categorias.component';
import { CONTRATOS_TABS } from './fin-head.component';
import { MinisteriosComponent } from './ministerios.component';

/**
 * Contratos (/contratos): one screen, four lists under one head, each a tab in the address (?lista=ministerios | categorias |
 * empresas | municipios; the first is the default). Every list has the same parts in the same place (vp-fin-head, one chart, the
 * sticky filter bar, rows that open in place). The old addresses (/ministerios, /categorias, /categoria/:cpv, /empresas,
 * /municipios, /municipio/:nif) redirect here with the row open (app.routes.ts). Only a company or body keeps a page (/entidade/:nif).
 */
@Component({
  selector: 'vp-contratos',
  standalone: true,
  imports: [MinisteriosComponent, CategoriasComponent, MunicipiosComponent],
  template: `
    @switch (lista()) {
      @case ('categorias') { <vp-categorias /> }
      @case ('municipios') { <vp-municipios /> }
      @default { <vp-ministerios /> }
    }
  `
})
export class ContratosComponent {
  /** The old tab ?lista=empresas is now its own screen. */
  private readonly moved = (() => {
    const r = inject(ActivatedRoute).snapshot.queryParamMap;
    if (r.get('lista') === 'empresas') { const q: Record<string, string> = {}; r.keys.filter(k => k !== 'lista').forEach(k => q[k] = r.get(k)!); void inject(Router).navigate(['/entidades'], { queryParams: q, replaceUrl: true }); }
    return true;
  })();
  readonly lista = toSignal(inject(ActivatedRoute).queryParamMap.pipe(map(p => {
    const k = p.get('lista') ?? '';
    return CONTRATOS_TABS.some(t => t.key === k) ? k : CONTRATOS_TABS[0].key;
  })), { initialValue: CONTRATOS_TABS[0].key });
}
