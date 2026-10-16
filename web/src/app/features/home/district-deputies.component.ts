import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesService } from '../../core/parties.service';
import { PARTY_COLOR_RULE, partyColor } from '../../core/party-colors';
import { BIO_URL, DEPUTIES_LIST_URL } from '../../core/provenance/party-receipts';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ptDate } from '../votes/vote-receipts';
import { circleOf } from '../../core/text';

interface Row { id: string; name: string; code: string; color: string; }

/** This browser's last chosen district (localStorage: never sent anywhere). */
const STORE_KEY = 'relator.district';

const readStored = (): string => { try { return localStorage.getItem(STORE_KEY) ?? ''; } catch { return ''; } };
const writeStored = (v: string): void => { try { if (v) localStorage.setItem(STORE_KEY, v); else localStorage.removeItem(STORE_KEY); } catch { /* private mode: not remembered */ } };

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'pt');

/**
 * "Os deputados do teu círculo": the counted deputies of one electoral district, from parties.json
 * (already loaded for the hemicycle). Alphabetical, no ranking. The choice is remembered in this browser only.
 */
@Component({
  selector: 'vp-district-deputies',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  template: `
    <div class="section-head"><h2 id="district-title">Os deputados do teu círculo</h2></div>
    <p class="section-note">Os deputados contados nos lugares, por círculo eleitoral e por ordem alfabética.</p>

    <!-- PC: every district as a button, with its seat count; phone: the same choice as a dropdown (CSS shows one). -->
    <div class="d-chips" role="group" aria-label="Círculo eleitoral">
      @for (d of districts(); track d) {
        <button type="button" [attr.aria-pressed]="d === district()" (click)="pick(d)">{{ d }} <small>{{ seats()[d] }}</small></button>
      }
    </div>
    <label class="pick" for="district-select">Círculo eleitoral</label>
    <select id="district-select" [value]="district()" (change)="choose($event)">
      <option value="">Escolhe o teu círculo</option>
      @for (d of districts(); track d) { <option [value]="d" [selected]="d === district()">{{ d }}</option> }
    </select>

    <p class="count">
      <span aria-live="polite">@if (district()) {<b>{{ rows().length }}</b> {{ rows().length === 1 ? 'deputado' : 'deputados' }} no círculo {{ circle(district()) }}}</span>
      @if (district()) { <vp-src [items]="countItems()" [title]="'Deputados do círculo ' + district()" /> }
    </p>

    @if (district()) {
      <p class="dots" aria-hidden="true">@for (r of rows(); track r.id) {<i [style.background]="r.color"></i>}</p>
      <ul class="list" [attr.aria-label]="'Deputados do círculo ' + district()">
        @for (r of rows(); track r.id) {
          <li>
            <a [routerLink]="['/deputado', r.id]">{{ r.name }}</a>
            <span class="ptag"><i [style.background]="r.color" aria-hidden="true"></i>{{ r.code }}</span>
          </li>
        }
      </ul>
      @if (uncounted().length; as n) {
        <p class="small">
          Mais {{ n }} {{ n === 1 ? 'deputado' : 'deputados' }} deste círculo sem situação atual no ficheiro oficial, não {{ n === 1 ? 'contado' : 'contados' }}:
          {{ uncountedNames() }}&ngsp;<vp-src [items]="uncountedItems()" title="Deputados não contados" />
        </p>
      }
      <p class="small">{{ colorRule }}</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .pick { font-size: 13px; font-weight: 600; color: var(--muted); }
    select { max-width: 100%; }
    .d-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .d-chips button {
      display: inline-flex; align-items: baseline; gap: 6px; min-height: 34px; padding: 4px 12px; border: 1px solid var(--line-strong); border-radius: 999px;
      background: var(--surface); color: var(--ink); font: 600 13px var(--sans); cursor: pointer; transition: border-color .15s, box-shadow .15s, background .15s;
    }
    .d-chips button small { font-size: 12px; font-weight: 500; color: var(--muted); font-variant-numeric: tabular-nums; }
    .d-chips button:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .d-chips button[aria-pressed="true"] { background: var(--green); border-color: var(--green); color: #fff; }
    .d-chips button[aria-pressed="true"] small { color: inherit; opacity: .85; }
    @media (min-width: 760px) { .pick, select { display: none; } }
    @media (max-width: 759px) { .d-chips { display: none; } }
    .dots { display: flex; flex-wrap: wrap; gap: 4px; margin: 0; }
    .dots i { width: 12px; height: 12px; border-radius: 50%; }
    .count { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; margin: 4px 0 0; font-size: 15px; }
    .list { list-style: none; margin: 0; padding: 0; columns: 4 220px; column-gap: 24px; }
    .list li {
      display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 8px 0;
      border-bottom: 1px solid var(--line); break-inside: avoid; font-size: 15px;
    }
    .list a { color: var(--green); text-decoration: none; font-weight: 600; overflow-wrap: anywhere; }
    .list a:hover { text-decoration: underline; }
    .ptag { flex: none; }
    .small { margin: 0; font-size: 13px; line-height: 1.45; color: var(--muted); }
    .small vp-src { margin-left: 4px; }
  `
})
export class DistrictDeputiesComponent {
  readonly circle = circleOf;
  private readonly file = toSignal(inject(PartiesService).file$);
  private readonly inParliament = computed(() => this.file()?.parties.filter(p => p.inParliament) ?? []);

  /** The chosen district; '' = none. */
  private readonly chosen = signal(readStored());
  /** A remembered name that is no longer a district in the file is ignored. */
  readonly district = computed(() => this.districts().includes(this.chosen()) ? this.chosen() : '');

  /** Every district named in the counted deputies (field district), official names, alphabetical. */
  readonly districts = computed(() =>
    [...new Set(this.inParliament().flatMap(p => p.deputies.map(d => d.district)))].sort((a, b) => a.localeCompare(b, 'pt')));

  readonly rows = computed<Row[]>(() => {
    const d = this.district();
    if (!d) return [];
    return this.inParliament()
      .flatMap(p => p.deputies.filter(x => x.district === d).map(x => ({ id: x.id, name: x.name, code: p.code, color: partyColor(p.code) })))
      .sort(byName);
  });

  /** The count, then each party's part of it, with the rule parties.json carries for the deputies by district. */
  readonly countItems = computed<ReceiptItem[]>(() => {
    const d = this.district();
    const parties = this.inParliament()
      .map(p => ({ p, names: p.deputies.filter(x => x.district === d).map(x => x.name).sort((a, b) => a.localeCompare(b, 'pt')) }))
      .filter(x => x.names.length && x.p.deputiesSrc);
    const first = parties[0]?.p.deputiesSrc;
    if (!first) return [];
    return [
      {
        label: `Deputados do círculo ${d}`, value: String(this.rows().length), verifyUrl: DEPUTIES_LIST_URL,
        src: { source: first.source, field: `${first.field} (DepCPDes = "${d}")`, rule: `Soma dos deputados listados no círculo ${d} em todos os partidos. ${first.rule ?? ''}`.trim() }
      },
      ...parties.map(({ p, names }) => ({
        label: `${p.code} · ${d}`, value: `${names.length}\n${names.join(', ')}`, src: p.deputiesSrc!, verifyUrl: DEPUTIES_LIST_URL
      }))
    ];
  });

  /** Deputies of this district the file gives no current situation for (as the hemicycle shows them). Not counted. */
  readonly uncounted = computed(() => (this.file()?.noCurrentStatus?.deputies ?? []).filter(x => x.district === this.district()));
  readonly uncountedNames = computed(() => this.uncounted().map(x => `${x.name} (${x.party ?? 'sem partido no ficheiro'})`).join(', '));
  readonly uncountedItems = computed<ReceiptItem[]>(() => {
    const src = this.file()?.noCurrentStatus?.src;
    return src ? this.uncounted().map(x => ({
      label: `Não contado: ${x.name}`,
      value: `${x.party ?? 'sem partido no ficheiro'} · ${x.district}\nÚltima situação registada: ${x.lastStatus ?? 'a fonte não indica'}, até ${ptDate(x.lastEnd)}`,
      src, verifyUrl: BIO_URL + x.id
    })) : [];
  });

  readonly colorRule = PARTY_COLOR_RULE;

  /** Seats per district, for the PC buttons. */
  readonly seats = computed(() => {
    const n: Record<string, number> = {};
    for (const p of this.inParliament()) for (const d of p.deputies) n[d.district] = (n[d.district] ?? 0) + 1;
    return n;
  });

  /** A district button (PC). */
  pick(d: string): void { this.chosen.set(d); writeStored(d); }

  choose(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const d = this.districts().includes(value) ? value : '';
    this.chosen.set(d);
    writeStored(d);
  }
}
