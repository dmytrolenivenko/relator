import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { ActivityService } from '../../core/activity.service';
import { PercursoService } from '../../core/percurso.service';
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
        <ul class="jl" id="jt-list">
          @for (o of shown(); track o.id) {
            <li>
              <p class="m">{{ o.type }} {{ o.number }}@if (o.author) { · {{ o.author }}}</p>
              <p class="t">
                @if (o.page) { <a [routerLink]="['/iniciativa', o.id]">{{ o.title }} ›</a> }
                @else { {{ o.title }} <a class="off" [href]="official + o.id" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a> }
              </p>
              @if (o.stage) { <p class="s">{{ o.stage }}</p> }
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
    .jl { list-style: none; margin: 0; padding: 0; display: grid; }
    .jl li { padding: 10px 0; border-bottom: 1px solid var(--line); display: grid; gap: 2px; }
    .jl li:first-child { padding-top: 2px; }
    .m, .s { margin: 0; font-size: 13px; color: var(--muted); }
    .t { margin: 0; font-size: 15px; line-height: 1.4; overflow-wrap: anywhere; }
    .t a { font-weight: 600; color: var(--ink); text-decoration: none; }
    .t a:hover { color: var(--green); text-decoration: underline; }
    .t a.off { font-weight: 400; font-size: 13px; color: var(--green); margin-left: 6px; white-space: nowrap; }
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
