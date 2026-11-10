import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/influence.service';
import { noIndex, pageTitle } from '../../core/page-title';
import { hearingDescription, hearingName } from '../../core/seo-text';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ThemeChipComponent } from '../../core/theme-chip.component';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { HearingKind, hearingLink, hearingRow } from './hearing-row';
import { GROUPS, hearingUrl, ptDate } from './influencia.util';
import { lawPath } from './laws';

const TEXT = {
  audicao: { one: 'Audição', list: 'Audições', path: '/audicoes', who: 'Quem foi ouvido', note: 'A comissão chamou quem quis ouvir.' },
  audiencia: { one: 'Audiência', list: 'Audiências', path: '/audiencias', who: 'Quem pediu para ser recebido', note: 'Quem pediu para ser recebido por uma comissão.' }
} as const;

/** The other hearings of the same committee on the same day, at most. */
const SAME_DAY = 8;

/**
 * One hearing or audience on its own page (/audicao/:id, /audiencia/:id): who the committee heard, the subject whole, the laws it cites
 * and the others of that committee that day. The two kinds have two id series, so two paths and one component (the route's `kind`).
 * Everything is the file's own words (influencia.json); an organisation's name links to nothing else (design.md §6.6).
 */
@Component({
  selector: 'vp-hearing',
  standalone: true,
  imports: [RouterLink, CheckedTagComponent, ThemeChipComponent, ListRowComponent, CopyLinkComponent],
  template: `
    @if (file(); as f) {
      @if (h(); as h) {
        <header>
          <p class="kick"><a [routerLink]="t().path">{{ t().list }}</a> › <b>{{ t().one }}</b> · {{ h.n }}@if (h.date) { · {{ ptDate(h.date) }} }@if (h.status && h.status !== 'Concedida') { · {{ h.status }} }</p>
          <h1>{{ h.who.length ? h.who[0] : t().one }}@if (h.who.length > 1) { <span class="plus"> e mais {{ h.who.length - 1 }}</span> }</h1>
          <p class="chips">
            <vp-theme-chip [committee]="h.c ? f.committees[h.c] : null" [code]="h.c" />
            <span class="grp">{{ group() }}</span>
          </p>
        </header>
        @if (h.subject) { <p class="subject">{{ h.subject }}</p> }
        <section aria-labelledby="h-who">
          <h2 id="h-who">{{ t().who }} <small>{{ h.who.length }}</small></h2>
          <ul class="who">@for (w of h.who; track $index) { <li>{{ w }}</li> }</ul>
        </section>
        @if (about().length) {
          <section aria-labelledby="h-about">
            <h2 id="h-about">Sobre {{ about().length === 1 ? 'esta iniciativa' : 'estas iniciativas' }}</h2>
            <ul class="about">
              @for (a of about(); track a.id) {
                <li><a [routerLink]="a.path" [queryParams]="{ abrir: a.id }">{{ a.type }} {{ a.number }} ›</a> <span class="t">{{ a.title }}</span>@if (a.stage) { <span class="s"> · {{ a.stage }}</span> }</li>
              }
            </ul>
          </section>
        }
        @if (same().length) {
          <section aria-labelledby="h-same">
            <h2 id="h-same">Na mesma comissão, nesse dia <small>{{ same().length }}</small></h2>
            <div class="ltab">
              <ol class="lrows">
                @for (r of same(); track r.key) { <li><vp-list-row [row]="r" [open]="opened() === r.key" (toggle)="toggle(r.key)" /></li> }
              </ol>
            </div>
          </section>
        }
        <p class="acts">
          <a [href]="official()" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a>
          <vp-copy-link [path]="path()" />
        </p>
        <vp-checked [files]="[f]" />
      } @else {
        <h1>{{ t().one }} não encontrada</h1>
        <p class="note">Não há nenhum registo com este número nos dados publicados. <a [routerLink]="t().path">Ver {{ t().list.toLowerCase() }}</a></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 22px; }
    h1 { margin: 0; font-size: clamp(28px, 4.6vw, 42px); line-height: 1.1; text-wrap: balance; overflow-wrap: anywhere; }
    h1 .plus { font-weight: 400; color: var(--muted); }
    h2 { margin: 0 0 8px; font-size: 20px; }
    h2 small { font-size: 14px; font-weight: 500; color: var(--muted); }
    .kick { margin: 0 0 6px; font-size: 13px; color: var(--muted); }
    .kick b { color: var(--ink); }
    .chips { margin: 10px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
    .grp { font-size: 13px; color: var(--muted); }
    .subject { margin: 0; font-size: 16px; line-height: 1.55; max-width: 75ch; overflow-wrap: anywhere; }
    ul { list-style: none; margin: 0; padding: 0; }
    .who li, .about li { padding: 8px 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
    .about .t { margin-left: 8px; color: var(--ink); font-weight: 600; }
    .about .s { color: var(--muted); font-size: 13.5px; }
    .acts { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; font-size: 14px; font-weight: 600; }
    .note { margin: 0; font-size: 14px; color: var(--muted); }
  `
})
export class HearingPageComponent {
  /** Route params and data, bound by withComponentInputBinding: the official id, and which of the two lists it is in. */
  readonly id = input.required<string>();
  readonly kind = input.required<HearingKind>();

  readonly file = toSignal(inject(InfluenceService).file$);
  readonly t = computed(() => TEXT[this.kind()]);
  readonly ptDate = ptDate;
  readonly h = computed(() => (this.kind() === 'audiencia' ? this.file()?.audiencias : this.file()?.audicoes)?.find(x => x.id === this.id()) ?? null);
  readonly group = computed(() => GROUPS.find(g => g.key === this.h()?.g)?.label ?? '');
  readonly path = computed(() => hearingLink(this.kind(), this.id()).join('/'));
  readonly official = computed(() => hearingUrl(this.kind(), this.id()));

  /** The initiatives its record cites. */
  readonly about = computed(() => {
    const f = this.file(), h = this.h();
    return (h?.ini ?? []).map(i => ({ id: i, ini: f?.initiatives[i] })).filter(x => !!x.ini)
      .map(x => ({ id: x.id, type: x.ini!.type, number: x.ini!.number, title: x.ini!.title, stage: x.ini!.stage?.label ?? null, path: lawPath(x.ini!.stage) }));
  });

  /** The same committee's other hearings of that day, as the list's own rows. */
  readonly same = computed(() => {
    const f = this.file(), h = this.h();
    if (!f || !h?.c || !h.date) return [];
    const all = this.kind() === 'audiencia' ? f.audiencias : f.audicoes;
    return all.filter(x => x.id !== h.id && x.c === h.c && x.date === h.date).slice(0, SAME_DAY)
      .map(x => hearingRow(x, this.kind(), f.committees, f.initiatives));
  });
  readonly opened = signal<string | null>(null);
  toggle(id: string): void { this.opened.set(this.opened() === id ? null : id); }

  private readonly title = pageTitle(
    () => this.file() ? (this.h() ? hearingName(this.kind(), this.h()!.who) : `${this.t().one} não encontrada`) : null,
    () => {
      const h = this.h();
      return h ? hearingDescription(this.kind(), h.who, h.date, h.subject) : null;
    }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.h());
}
