import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { ActivityService } from '../../core/data/activity.service';
import { PercursoService } from '../../core/data/percurso.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

/** Rows shown before "Mostrar mais". */
const SHOWN = 5;
const OFFICIAL = 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=';

/**
 * "Discutida em conjunto com": the initiatives the file lists as debated together with this one
 * (IniEventos[].IniciativasConjuntas[], percurso.json `j`), in the file's order: type and number, the author as the file
 * writes it, the official title, and where each one is (its own stage, from activity.json). A title opens that initiative's
 * page here when its official id is one we publish; otherwise the official page. Under the Percurso on /iniciativa/:id and
 * /votacao/:id; nothing when the file lists none (or the data was built before this list was read).
 */
@Component({
  selector: 'vp-joint',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  template: `
    @if (list(); as l) {
      <section class="jt" aria-labelledby="jt-h">
        <div class="section-head"><h2 id="jt-h">Discutida em conjunto com</h2><vp-src [items]="items()" title="Discutida em conjunto com" /></div>
        <p class="section-note">{{ l.length }} {{ l.length === 1 ? 'iniciativa' : 'iniciativas' }}, pela ordem do ficheiro oficial.</p>
        <ul class="go-rows" id="jt-list">
          @for (o of shown(); track o.id) {
            <li>
              @if (o.page) {
                <a class="go-row" [routerLink]="['/iniciativa', o.id]"><small>{{ o.type }} {{ o.number }}@if (o.author) { · {{ o.author }}}@if (o.stage) { · {{ o.stage }}}</small><span class="go-t">{{ o.title }}<span class="go" aria-hidden="true"> ›</span></span></a>
              } @else {
                <!-- No page of ours: the row itself goes nowhere; only «Página oficial ↗» leaves the site. -->
                <div class="go-row off"><small>{{ o.type }} {{ o.number }}@if (o.author) { · {{ o.author }}}@if (o.stage) { · {{ o.stage }}}</small><span class="go-t">{{ o.title }}</span><small><a [href]="official + o.id" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a></small></div>
              }
            </li>
          }
        </ul>
        @if (l.length > SHOWN) {
          <button type="button" class="more" aria-controls="jt-list" [attr.aria-expanded]="all()" (click)="all.set(!all())">
            {{ all() ? 'Mostrar menos' : 'Mostrar mais ' + (l.length - SHOWN) }}
          </button>
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .jt { display: grid; gap: 8px; }
    .section-note { margin: 0; }
    /* Kicker (type · number · author · stage) above the title, as the Iniciativas list; the title follows with its › */
    .go-row > small:first-child { margin: 0 0 2px; }
    /* A row without a page of ours is not a link as a whole: no hover tint, no green title. */
    @media (hover: hover) { .go-row.off:hover { background: none; } }
    .go-row.off:hover .go-t { color: var(--ink); }
    .go-row.off small a { font-weight: 600; color: var(--green); text-decoration: none; white-space: nowrap; }
    .go-row.off small a:hover { text-decoration: underline; }
  `
})
export class JointComponent {
  /** Official IniId. */
  readonly iniId = input.required<string>();

  readonly SHOWN = SHOWN;
  readonly official = OFFICIAL;
  readonly all = signal(false);

  private readonly file = toSignal(inject(PercursoService).file$);
  private readonly raw = computed(() => this.file()?.initiatives[this.iniId()]?.j ?? []);
  /** activity.json (the titles and stages of our initiatives), read only when there is a list: the vote page does not otherwise load it. */
  private readonly activityService = inject(ActivityService);
  private readonly activity = toSignal(toObservable(computed(() => this.raw().length > 0))
    .pipe(switchMap(has => has ? this.activityService.file$ : of(null))));

  /** null when the file lists none (the section is not shown) and until the titles are in. */
  readonly list = computed(() => {
    const j = this.raw();
    const a = this.activity();
    if (!j.length || !a) return null;
    const ours = a.initiatives;
    return j.map(([id, author, type, number, title]) => {
      const o = ours[id];
      return {
        id, author,
        type: o?.type ?? type ?? '', number: o?.number ?? number ?? '', title: o?.title ?? title ?? '',
        stage: o?.stage?.label ?? null, page: !!o
      };
    });
  });
  readonly shown = computed(() => {
    const l = this.list() ?? [];
    return this.all() ? l : l.slice(0, SHOWN);
  });

  readonly items = computed((): ReceiptItem[] => {
    const f = this.file(), l = this.list();
    if (!f?.jointSrc || !l) return [];
    return [{
      label: 'Discutida em conjunto com', src: f.jointSrc,
      value: l.map(o => `${o.type} ${o.number}${o.author ? ` (${o.author})` : ''}: ${o.title}${o.stage ? ` · ${o.stage}` : ''}`).join('\n')
    }];
  });
}
