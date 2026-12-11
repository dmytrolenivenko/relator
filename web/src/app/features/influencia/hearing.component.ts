import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/data/influence.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { hearingDescription, hearingName } from '../../core/site/seo-text';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ThemeChipComponent } from '../../core/ui/theme-chip.component';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { ListRow, kindId, listStage } from '../../shared/list-row/list-row';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { HearingKind, hearingLink, hearingRow } from './hearing-row';
import { GROUPS, hearingUrl, ptDate } from './influencia.util';

const TEXT = {
  audicao: { one: 'Audição', list: 'Audições', path: '/audicoes', who: 'Quem foi ouvido', count: 'Ouvidos', other: 'audiencia' as HearingKind },
  audiencia: { one: 'Audiência', list: 'Audiências', path: '/audiencias', who: 'Quem pediu para ser recebido', count: 'Pediram', other: 'audicao' as HearingKind }
} as const;

/** The other hearings of the same committee on the same day, at most. */
const SAME_DAY = 8;

/**
 * One hearing or audience on its own page (/audicao/:id, /audiencia/:id; L3, docs/design.md §7.9): the L3 head and key facts,
 * the subject whole, who was heard, the initiatives its record cites (to their own page, with where they are), the same
 * committee's others that day, and «Ligado a». The two kinds have two id series, so two paths and one component (the route's
 * `kind`). Everything is the file's own words (influencia.json); an organisation's name links to nothing else (design.md §6.6).
 */
@Component({
  selector: 'vp-hearing',
  standalone: true,
  imports: [SectionHeadComponent, RouterLink, CheckedTagComponent, ThemeChipComponent, ListRowComponent, L3HeadComponent, StatStripComponent, L3PageComponent, L3RelatedComponent],
  template: `
    @if (file(); as f) {
      @if (h(); as h) {
        <vp-l3-page>
          <ng-container top>
            <vp-l3-head [trail]="{ label: t().list, link: t().path }" [kind]="t().one" [meta]="[h.n, h.date ? ptDate(h.date) : null]"
              [title]="h.who.length ? h.who[0] : t().one" [more]="h.who.length > 1 ? 'e mais ' + (h.who.length - 1) : null"
              [out]="[{ label: 'Página oficial', href: official() }]" [path]="path()" [src]="headItems()" [srcTitle]="t().one">
              <ng-container chips>
                <vp-theme-chip [committee]="h.c ? f.committees[h.c] : null" [code]="h.c" />
                @if (h.status) { <span class="result" [class.ok]="h.status === 'Concedida'">{{ h.status }}</span> }
                <span>{{ group() }}</span>
              </ng-container>
            </vp-l3-head>
            <vp-stat-strip [cells]="facts()" />
          </ng-container>

          @if (h.subject) {
            <section aria-labelledby="h-subj">
              <vp-section-head id="h-subj" title="Assunto" />
              <p class="subject">{{ h.subject }}</p>
            </section>
          }
          <section aria-labelledby="h-who">
            <vp-section-head id="h-who" [title]="t().who" [note]="h.who.length" />
            @if (h.who.length) { <ul class="who">@for (w of h.who; track $index) { <li>{{ w }}</li> }</ul> }
            @else { <p class="note">O ficheiro oficial não diz {{ kind() === 'audiencia' ? 'quem pediu para ser recebido' : 'quem foi ouvido' }} nesta {{ kind() === 'audiencia' ? 'audiência' : 'audição' }}.</p> }
          </section>
          @if (about().length) {
            <section aria-labelledby="h-about">
              <vp-section-head id="h-about" title="Sobre {{ about().length === 1 ? 'esta iniciativa' : 'estas iniciativas' }}" [note]="about().length" />
              <div class="ltab">
                <ol class="lrows">
                  @for (r of aboutRows(); track r.key) { <li><vp-list-row [row]="r" [open]="opened() === r.key" (toggle)="toggle(r.key)" /></li> }
                </ol>
              </div>
            </section>
          }
          @if (same().length) {
            <section aria-labelledby="h-same">
              <vp-section-head id="h-same" title="Na mesma comissão, nesse dia" [note]="same().length" />
              <div class="ltab">
                <ol class="lrows">
                  @for (r of same(); track r.key) { <li><vp-list-row [row]="r" [open]="opened() === r.key" (toggle)="toggle(r.key)" /></li> }
                </ol>
              </div>
            </section>
          }
          <vp-l3-related [links]="related()" />
          <vp-checked [files]="[f]" />
        </vp-l3-page>
      } @else {
        <h1>{{ t().one }} não encontrada</h1>
        <p class="note">Não há nenhum registo com este número nos dados publicados. <a [routerLink]="t().path">Ver {{ t().list.toLowerCase() }}</a></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    h1 { margin: 0; font-size: clamp(28px, 4.6vw, 42px); line-height: 1.1; overflow-wrap: anywhere; }
    .subject { margin: 14px 0 0; font-size: 16px; line-height: 1.55; max-width: 75ch; overflow-wrap: anywhere; }
    ul { list-style: none; margin: 10px 0 0; padding: 0; }
    .who { border-top: 1px solid var(--line); }
    .who li { padding: 9px 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; }
    /* The rows of the shared list (vp-list-row). */
    .ltab { margin-top: 10px; }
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
  /** The head's one «Fontes»: the record this page is, in the file it was read from. */
  readonly headItems = computed((): ReceiptItem[] => {
    const f = this.file(), h = this.h();
    if (!f || !h) return [];
    return [{ label: `${this.t().one} no registo oficial`, value: [h.n, h.date ? ptDate(h.date) : null].filter(Boolean).join(' · ') || this.id(), src: this.kind() === 'audiencia' ? f.src.audiencias : f.src.audicoes, verifyUrl: this.official() }];
  });

  /** The initiatives its record cites (every one has its own page: influencia.json joins only initiatives of activity.json). */
  readonly about = computed(() => {
    const f = this.file(), h = this.h();
    return (h?.ini ?? []).map(i => ({ id: i, ini: f?.initiatives[i] })).filter(x => !!x.ini)
      .map(x => ({ id: x.id, type: x.ini!.type, number: x.ini!.number, title: x.ini!.title, stage: x.ini!.stage ?? null }));
  });

  /** The same committee's other hearings of that day, as the list's own rows. */
  readonly same = computed(() => {
    const f = this.file(), h = this.h();
    if (!f || !h?.c || !h.date) return [];
    const all = this.kind() === 'audiencia' ? f.audiencias : f.audicoes;
    return all.filter(x => x.id !== h.id && x.c === h.c && x.date === h.date).slice(0, SAME_DAY)
      .map(x => hearingRow(x, this.kind(), f.committees, f.initiatives));
  });
  /** The laws it was about, as the lists of laws draw them (vp-list-row). */
  readonly aboutRows = computed((): ListRow[] => this.about().map(a => ({
    key: a.id, link: ['/iniciativa', a.id], official: [], date: a.stage?.date ?? null,
    kicker: { ...kindId(a.type, a.number), parts: a.stage ? [a.stage.label] : [], flag: null },
    title: a.title, more: 0, sub: null, label: null, num: { kind: 'step', stage: listStage(a.stage) },
    open: { kind: 'initiative', iniId: a.id, stage: listStage(a.stage), end: a.stage?.end ?? null, fact: null, committee: null, ended: !!a.stage?.end, authors: null, lastDate: a.stage?.date ?? null, vote: null, unknown: ['committee'] }
  })));
  readonly opened = signal<string | null>(null);
  toggle(id: string): void { this.opened.set(this.opened() === id ? null : id); }

  /** Four facts: the day, the committee, how many, and what it is about. */
  readonly facts = computed((): StatCell[] => {
    const f = this.file(), h = this.h();
    if (!f || !h) return [];
    const ab = this.about();
    return [
      { label: 'Data', n: h.date ? ptDate(h.date) : 'A fonte não indica', text: true },
      { label: 'Comissão', n: h.c ?? 'Não indicada', text: true },
      h.who.length
        ? { label: this.t().count, n: String(h.who.length), sub: this.group() || null }
        : { label: this.t().count, n: '—', sub: 'não indicado no ficheiro', text: true },
      ab.length
        ? { label: 'Sobre', n: ab.length === 1 ? `${ab[0].type} ${ab[0].number}` : `${ab.length} iniciativas`, sub: ab.length === 1 ? ab[0].stage?.label ?? null : null, text: true }
        : { label: 'Sobre', n: 'Nenhuma iniciativa citada', sub: 'no registo oficial', text: true }
    ];
  });

  readonly related = computed((): L3Link[] => {
    const f = this.file(), h = this.h();
    if (!f || !h) return [];
    const out: L3Link[] = [];
    for (const a of this.about().slice(0, 2)) {
      out.push({ kicker: 'Iniciativa', title: `${a.type} ${a.number}`, sub: a.stage ? `${a.stage.label} · o percurso, as votações` : 'O percurso e as votações', link: ['/iniciativa', a.id] });
    }
    const first = this.about()[0];
    if (first) {
      const count = (k: HearingKind) => (k === 'audiencia' ? f.audiencias : f.audicoes).filter(x => x.ini.includes(first.id)).length;
      for (const k of [this.kind(), this.t().other]) {
        const n = count(k), tx = TEXT[k];
        if (n > (k === this.kind() ? 1 : 0)) out.push({ kicker: tx.list, title: `${n} sobre ${first.type} ${first.number}`, sub: tx.who, link: tx.path, query: { ini: first.id } });
      }
    }
    if (!out.length) out.push({ kicker: this.t().list, title: `Todas as ${this.t().list.toLowerCase()}`, sub: 'As mais recentes primeiro', link: this.t().path });
    return out;
  });

  private readonly title = pageTitle(
    () => this.file() ? (this.h() ? hearingName(this.kind(), this.h()!.who) : `${this.t().one} não encontrada`) : null,
    () => {
      const h = this.h();
      return h ? hearingDescription(this.kind(), h.who, h.date, h.subject) : null;
    }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.h());
}
