import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { ActivityService } from '../../core/data/activity.service';
import { PercursoService } from '../../core/data/percurso.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { MoreComponent } from '../../shared/ui/more.component';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { ListRow, kindId } from '../../shared/list-row/list-row';
import { initiativeRow } from './initiative-row';

/** Rows shown before "Mostrar mais". */
const SHOWN = 5;
const OFFICIAL = 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=';

/**
 * "Discutida em conjunto com": the initiatives the file lists as debated together with this one (IniEventos[].IniciativasConjuntas[],
 * percurso.json `j`), in the file's order, as rows of the lists (vp-list-row; owner, 09-12-2026: the same row as Iniciativas, so it
 * opens in place with its simple title, Percurso and facts). One we publish is its Iniciativas row (activity.json); one we do not is
 * the same row built from what the joint list says (type, number, author, official title), with «Página oficial ↗». Under the Percurso
 * on /iniciativa/:id and /votacao/:id; nothing when the file lists none (or the data was built before this list was read).
 */
@Component({
  selector: 'vp-joint',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, ListRowComponent],
  template: `
    @if (list(); as l) {
      <section class="jt" aria-labelledby="jt-h">
        <vp-section-head id="jt-h" title="Discutida em conjunto com" [src]="items()" srcTitle="Discutida em conjunto com" />
        <div class="ltab" id="jt-list">
          <ol class="lrows">
            @for (r of shown(); track r.key) {
              <li><vp-list-row [row]="r" [open]="opened() === r.key" (toggle)="opened.set(opened() === r.key ? null : r.key)" /></li>
            }
          </ol>
        </div>
        @if (l.length > SHOWN) {
          <vp-more mode="all" [shown]="SHOWN" [total]="l.length" [expanded]="all()" controls="jt-list" (more)="all.set(!all())" />
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .jt { display: grid; gap: 8px; }
  `
})
export class JointComponent {
  /** Official IniId. */
  readonly iniId = input.required<string>();

  readonly SHOWN = SHOWN;
  readonly all = signal(false);
  /** The one opened row, one at a time as in every list. */
  readonly opened = signal<string | null>(null);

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
    const committees = new Map(a.themes.map(t => [t.id, t.name]));
    return j.map(([id, author, type, number, title]) => {
      const o = a.initiatives[id];
      const row: ListRow = o ? initiativeRow(o, o.themeId ? committees.get(o.themeId) ?? null : null) : {
        key: id, link: null, official: [{ href: OFFICIAL + id, label: 'Página oficial' }], date: null,
        kicker: { ...kindId(type ?? '', number ?? ''), parts: author ? [author] : [], flag: null },
        title: title ?? '', more: 0, sub: null, label: null, num: { kind: 'step', stage: null },
        open: { kind: 'initiative', iniId: id, stage: null, end: null, fact: null, committee: null, ended: false, authors: author ?? null, lastDate: null, vote: null }
      };
      return { id, author, type: o?.type ?? type ?? '', number: o?.number ?? number ?? '', title: o?.title ?? title ?? '', stage: o?.stage?.label ?? null, row };
    });
  });
  readonly shown = computed(() => {
    const l = this.list() ?? [];
    return (this.all() ? l : l.slice(0, SHOWN)).map(o => o.row);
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
