import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeputiesService } from '../../core/deputies.service';
import { TermComponent } from '../../core/glossary/term.component';
import { DeputyProfile } from '../../core/models/deputy.models';
import { PartiesFile } from '../../core/models/party.models';
import { PartiesService } from '../../core/parties.service';
import { BIO_URL, DEPUTIES_LIST_URL } from '../../core/provenance/party-receipts';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { ptDate } from '../votes/vote-receipts';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/** Every current deputy, grouped by party only, in the home page's party order; names alphabetical. */
@Component({
  selector: 'vp-deputies',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, TermComponent, CheckedTagComponent],
  template: `
    <section class="intro">
      <h1><vp-term t="Deputado">Deputados</vp-term></h1>
      @if (file(); as f) {
        <p class="lede">Os {{ f.deputies.length }} deputados com situação atual "Efetivo…" na legislatura {{ f.legislature }}, por partido.
          Abre um partido para ver os deputados; cada nome abre a página do deputado.</p>
        <vp-checked [files]="checkedFiles()" />
      }
    </section>

    @if (groups().length) {
      <nav class="jump" aria-label="Partidos">
        @for (g of groups(); track g.code) { <a [href]="'#' + g.slug" (click)="jump($event, g.slug)">{{ g.code }}@if (g.deputies.length) { <b>{{ g.deputies.length }}</b> }</a> }
        <button type="button" class="all" (click)="setAll(!allOpen())">{{ allOpen() ? 'Fechar todos' : 'Abrir todos' }}</button>
      </nav>

      <div class="parties">
      @for (g of groups(); track g.code) {
        <details class="party" [id]="g.slug" [open]="opened().has(g.slug)" (toggle)="onToggle(g.slug, $event)">
          <summary>
            <div class="logo">@if (g.logo) { <img [src]="g.logo" [alt]="'Símbolo: ' + g.name" loading="lazy"> } @else { <span>{{ g.code }}</span> }</div>
            <h2>{{ g.name }}</h2>
            @if (g.deputies.length) {
              <span class="count">{{ g.deputies.length }} {{ g.deputies.length === 1 ? 'deputado' : 'deputados' }}</span>
              <vp-src [src]="g.seatsSrc" [label]="'Deputados de ' + g.code" [value]="g.deputies.length" [verifyUrl]="deputiesListUrl" />
            }
            @if (g.uncounted.length) {
              <span class="count">{{ g.deputies.length ? '+ ' : '' }}{{ g.uncounted.length }} não {{ g.uncounted.length === 1 ? 'contado' : 'contados' }}</span>
              <vp-src [items]="uncountedItems(g.uncounted)" [title]="'Lugares não contados de ' + g.code" />
            }
            <span class="caret" aria-hidden="true">›</span>
          </summary>
          <a class="party-link" [routerLink]="['/partido', g.slug]">Página do partido {{ g.code }} ›</a>
          @if (g.deputies.length) {
          <ul>
            @for (d of g.deputies; track d.id) {
              <li>
                <a [routerLink]="['/deputado', d.id]">
                  <span class="name">{{ d.name.value }}</span>
                  <span class="meta">{{ d.district.value }}@if (d.status.value !== 'Efetivo') { · {{ d.status.value }} }</span>
                </a>
              </li>
            }
          </ul>
          }
          @if (g.uncounted.length) {
            <div class="uncounted">
              <p><b>Lugares não contados</b> <vp-src [items]="uncountedItems(g.uncounted)" [title]="'Lugares não contados de ' + g.code" /><br>
                O ficheiro oficial não indica a situação atual de {{ g.uncounted.length }} {{ g.uncounted.length === 1 ? 'deputado' : 'deputados' }}.</p>
              <ul>
                @for (x of g.uncounted; track x.id) {
                  <li>
                    <a [href]="bioUrl + x.id" target="_blank" rel="noopener">
                      <span class="name">{{ x.name }} ↗</span>
                      <span class="meta">{{ x.district }} · última situação registada: {{ x.lastStatus ?? 'a fonte não indica' }}, até {{ date(x.lastEnd) }}</span>
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
        </details>
      }
      </div>
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 28px; }
    h1 { margin: 0 0 8px; font-size: clamp(30px, 5vw, 40px); letter-spacing: -.02em; }
    .lede { margin: 0; color: var(--muted); max-width: 64ch; }
    .note { color: var(--muted); }
    .jump { display: flex; flex-wrap: wrap; gap: 6px; }
    .jump a { font-size: 13px; padding: 5px 10px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); color: var(--ink); text-decoration: none; }
    .jump a:hover { border-color: var(--green); }
    .jump b { color: var(--muted); font-weight: 600; margin-left: 2px; font-variant-numeric: tabular-nums; }
    .jump .all { font: 500 13px var(--sans); padding: 5px 10px; border: 0; background: none; color: var(--green); text-decoration: underline; cursor: pointer; }
    .parties { display: grid; gap: 8px; }
    .party { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; scroll-margin-top: 16px; }
    .party[open] { padding-bottom: 12px; }
    summary { display: flex; align-items: center; gap: 12px; padding: 10px 14px; cursor: pointer; list-style: none; border-radius: 12px; }
    summary::-webkit-details-marker { display: none; }
    summary:hover { background: var(--bg); }
    .caret { margin-left: auto; color: var(--muted); font-size: 18px; transition: transform .15s; }
    .party[open] .caret { transform: rotate(90deg); color: var(--green); }
    .party-link { display: inline-block; margin: 4px 14px 10px; font-size: 13px; color: var(--green); }
    .party ul { padding: 0 14px; }
    .logo { flex: none; width: 40px; height: 40px; display: grid; place-items: center; background: #fff; border: 1px solid var(--line); border-radius: 8px; padding: 4px; }
    .logo img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .logo span { font-size: 11px; font-weight: 700; color: var(--muted); }
    h2 { margin: 0; font-size: 15.5px; }
    .count { color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: 6px; }
    li a { display: grid; gap: 1px; height: 100%; box-sizing: border-box; background: var(--bg); border: 1px solid transparent; border-radius: 10px; padding: 8px 12px; color: var(--ink); text-decoration: none; }
    li a:hover { border-color: var(--green); background: var(--surface); }
    li a:hover .name { color: var(--green); }
    .name { font-weight: 600; font-size: 14px; }
    .meta { font-size: 12.5px; color: var(--muted); }
    .uncounted { display: grid; gap: 8px; padding: 0 14px; }
    .party ul + .uncounted { margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--line); }
    .uncounted p { margin: 0; font-size: 13px; line-height: 1.45; color: var(--muted); }
    .uncounted b { color: var(--ink); font-weight: 600; }
    .uncounted vp-src { margin-left: 4px; }
    .party .uncounted ul { padding: 0; }
  `
})
export class DeputiesComponent {
  readonly file = toSignal(inject(DeputiesService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);

  readonly deputiesListUrl = DEPUTIES_LIST_URL;
  readonly bioUrl = BIO_URL;
  readonly date = ptDate;
  readonly checkedFiles = computed(() => [this.file(), this.parties()]);

  /** Party order, names and logos from parties.json; the people from deputies.json (same download). */
  readonly groups = computed(() => {
    const deputies = this.file()?.deputies ?? [];
    const parties = this.parties()?.parties ?? [];
    if (!deputies.length || !parties.length) return [];

    const byParty = new Map<string, DeputyProfile[]>();
    for (const d of deputies) byParty.set(d.party.value, [...(byParty.get(d.party.value) ?? []), d]);

    // Deputies the file gives no current situation for (N1): not counted, shown under their party (as on the home page).
    const uncounted = new Map<string, Uncounted[]>();
    for (const x of this.parties()?.noCurrentStatus?.deputies ?? []) {
      if (x.party) uncounted.set(x.party, [...(uncounted.get(x.party) ?? []), x]);
    }

    return parties
      .filter(p => byParty.has(p.code) || uncounted.has(p.code))
      .map(p => ({
        code: p.code, slug: p.slug, name: p.name.value, logo: p.logo?.path ?? null,
        seatsSrc: p.seats.src,
        deputies: [...(byParty.get(p.code) ?? [])].sort((a, b) => a.name.value.localeCompare(b.name.value, 'pt')),
        uncounted: uncounted.get(p.code) ?? []
      }));
  });

  /** Parties whose list is open. All closed by default, so the page fits on one screen. */
  readonly opened = signal(new Set<string>());
  readonly allOpen = computed(() => this.groups().length > 0 && this.groups().every(g => this.opened().has(g.slug)));

  onToggle(slug: string, event: Event): void {
    const open = (event.target as HTMLDetailsElement).open;
    const next = new Set(this.opened());
    if (open) next.add(slug); else next.delete(slug);
    this.opened.set(next);
  }

  setAll(open: boolean): void {
    this.opened.set(open ? new Set(this.groups().map(g => g.slug)) : new Set());
  }

  /** Each deputy not counted, as the file has them. */
  uncountedItems(list: Uncounted[]): ReceiptItem[] {
    const src = this.parties()?.noCurrentStatus?.src;
    return src ? list.map(x => ({
      label: `Não contado: ${x.name}`,
      value: `${x.party ?? 'sem partido no ficheiro'} · ${x.district}\nÚltima situação registada: ${x.lastStatus ?? 'a fonte não indica'}, até ${ptDate(x.lastEnd)}`,
      src, verifyUrl: BIO_URL + x.id
    })) : [];
  }

  /** /deputados#ps (a link from the party page, or a reload): open that party and scroll to it once the lists are in. */
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private handledFragment: string | null = null;

  constructor() {
    effect(() => {
      const slug = this.fragment();
      if (!slug || slug === this.handledFragment || !this.groups().some(g => g.slug === slug)) return;
      this.handledFragment = slug;
      untracked(() => this.openAndScroll(slug));
    }, { allowSignalWrites: true });
  }

  /** Opens the party and scrolls to it, without touching the router's URL. */
  jump(event: Event, slug: string): void {
    event.preventDefault();
    this.openAndScroll(slug);
  }

  private openAndScroll(slug: string): void {
    this.opened.set(new Set([...this.opened(), slug]));
    setTimeout(() => document.getElementById(slug)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
}
