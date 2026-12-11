import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { DeputiesService } from '../../core/data/deputies.service';
import { PercursoEvent, Stage } from '../../core/models/activity.models';
import { Position } from '../../core/models/vote.models';
import { PercursoService } from '../../core/data/percurso.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VotesService } from '../../core/data/votes.service';
import { VoteBarComponent } from '../votes/vote-bar.component';
import { POSITION_LABEL, ptDate } from '../votes/vote-receipts';
import { dateRange as range } from '../../core/format';
import { stepState } from '../../core/util/percurso-steps';
import { MoreComponent } from '../../shared/ui/more.component';

/** Committee rows shown before «Ver as N comissões». */
const ROWS = 5;

type Positions = Record<string, Position | null> | null;
interface ShownVote { id: string; result: string | null; unanimous: boolean; positions: Positions; page: boolean; here: boolean }
/** One official phase, or several with the same name in one stage (said once, with how many and from when to when). */
interface Phase { fase: string; from: string | null; to: string | null; n: number; votes: ShownVote[] }
interface Rapporteur { id: string | null; name: string; party: string | null; page: boolean }
/** One row of a stage's committee table: a committee, its rapporteurs (first row of that committee only) and one of its votes. */
interface CommitteeRow {
  key: string; committee: string | null; rel: Rapporteur[];
  vote: { result: string | null; unanimous: boolean; positions: Positions; description: string | null; date: string | null } | null;
}

/**
 * The whole route of one initiative (percurso.json): its stages from top to bottom, each with its dates and, one tap away, what
 * happened in it. Under the head on /iniciativa/:id and /votacao/:id (docs/design.md §7.5 `vp-percurso`).
 * Inside a stage, in this order: the **committee table** (one row per committee vote, with the committee's rapporteurs and one
 * square per party; committees with a rapporteur and no vote in the file follow, marked so), then the **phases**, each name said
 * once («×9» and a date range when the file repeats it). Committee votes are labelled as such, never a link to /votacao (they are
 * not on /votacoes). Rapporteurs and committee votes are absent in files built before they were read: the stage then shows only
 * its phases.
 */
@Component({
  selector: 'vp-percurso',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, RouterLink, SourceChipComponent, VoteBarComponent],
  template: `
    @if (route(); as r) {
      <section class="pc" aria-labelledby="pc-h">
        <vp-section-head id="pc-h" title="Percurso" [note]="r.count + (r.count === 1 ? ' fase' : ' fases') + (r.from ? ' · ' + date(r.from) + ' a ' + date(r.to) : '')" [src]="items()" srcTitle="Percurso" />
        <ol class="steps">
          @for (g of r.groups; track g.key) {
            <li [class]="g.state">
              <span class="dot" aria-hidden="true"></span>
              <!-- PC: the stage's dates in a column left of the dots, as «Quem foi ouvido» (owner, 09-12-2026); narrow: after the name (.nd). -->
              <span class="when">{{ g.when }}</span>
              @if (g.phases.length || g.rows.length) {
                <!-- A stage that opens: the line is the click (as every row that opens), the chevron right after its label. -->
                <div class="ph-h" (click)="flip(g.key)">
                  <b>{{ g.name }}</b>@if (g.note) { <span class="nt">{{ g.note }}</span> }@if (g.when) { <span class="nt nd">{{ g.when }}</span> }
                  <button type="button" class="caret lrow-chev" [attr.aria-expanded]="isOpen(g)" [attr.aria-controls]="'pc-' + g.key" [attr.aria-label]="(isOpen(g) ? 'Fechar: ' : 'Abrir: ') + g.name"></button>
                </div>
                @if (isOpen(g)) {
                  <div class="in" [id]="'pc-' + g.key">
                    @if (g.rows.length) {
                      <div class="cm">
                        <p class="sub">Nas comissões · {{ g.voted }} {{ g.voted === 1 ? 'votação' : 'votações' }}@if (g.committees > 1) { em {{ g.committees }} comissões }</p>
                        <p class="order" aria-hidden="true">Por ordem: {{ r.parties.join(' · ') }}</p>
                        <table class="mx">
                          <thead>
                            <tr>
                              <th scope="col">Comissão</th>
                              <th scope="col">Votação</th>
                              @for (p of r.parties; track p) { <th scope="col" class="p">{{ abbr(p) }}</th> }
                            </tr>
                          </thead>
                          <tbody>
                            @for (c of shownRows(g); track c.key) {
                              <tr>
                                <th scope="row" class="c">
                                  <span class="cn">{{ short(c.committee) }}</span>
                                  @if (c.rel.length) {
                                    <small>{{ c.rel.length === 1 ? 'Relator' : 'Relatores' }}:
                                      @for (p of c.rel; track $index; let last = $last) {
                                        @if (p.page) { <a [routerLink]="['/deputado', p.id]">{{ p.name }}</a> } @else { {{ p.name }} }@if (p.party) { ({{ p.party }})}{{ last ? '' : ', ' }}
                                      }
                                    </small>
                                  }
                                  @if (c.vote?.description) { <small class="ds">{{ c.vote!.description }}</small> }
                                  @if (c.vote?.positions; as ps) {
                                    <span class="ph" aria-hidden="true">@for (p of r.parties; track p) { <i [class]="'sq ' + sq(ps[p])"></i> }</span>
                                  }
                                </th>
                                <td class="r">
                                  @if (c.vote; as v) {
                                    <span class="result" [class.ok]="v.result === 'Aprovado'" [class.no]="v.result === 'Rejeitado'">{{ v.result ?? 'Sem resultado' }}</span>
                                    @if (v.date) { <span class="dt">{{ date(v.date) }}</span> }
                                    @if (v.unanimous) { <small>unânime no ficheiro</small> }
                                  } @else { <small>sem votação no ficheiro</small> }
                                </td>
                                @for (p of r.parties; track p) {
                                  <td class="p">@if (c.vote?.positions; as ps) { <i [class]="'sq ' + sq(ps[p])" [attr.title]="p + ': ' + word(ps[p])"></i><span class="sr-only">{{ p }}: {{ word(ps[p]) }}</span> }</td>
                                }
                              </tr>
                            }
                          </tbody>
                        </table>
                        <p class="legend" aria-hidden="true">
                          <span><i class="sq F"></i>A favor</span><span><i class="sq C"></i>Contra</span><span><i class="sq A"></i>Abstenção</span>
                          <span><i class="sq X"></i>Ausente</span><span><i class="sq n"></i>Fora da linha oficial</span>
                        </p>
                        @if (g.rows.length > ROWS) {
                          <vp-more mode="all" [shown]="ROWS" [total]="g.rows.length" [noun]="['linha', 'linhas']" [expanded]="all().has(g.key)" (more)="toggle(g.key)" />
                        }
                      </div>
                    }
                    @if (g.phases.length) {
                      @if (g.rows.length) { <p class="sub">Fases oficiais</p> }
                      <ul class="evs">
                        @for (e of g.phases; track $index) {
                          <li>
                            <span class="d">{{ range(e.from, e.to) }}</span>
                            <div>
                              {{ e.fase }}@if (e.n > 1) { <span class="x">×{{ e.n }}</span> }
                              @for (v of e.votes; track v.id) {
                                <div class="vt">
                                  <div class="vl">
                                    @if (v.result) { <span class="result" [class.ok]="v.result === 'Aprovado'" [class.no]="v.result === 'Rejeitado'">{{ v.result }}</span> }
                                    @if (v.here) { <span>esta votação</span> }
                                    @else if (v.unanimous) { <span>Marcada como unânime no ficheiro oficial</span> }
                                    <!-- Only a split vote has more on its page (each party's column, the deputies who voted apart). -->
                                    @if (v.page && !v.unanimous) { <a class="open" [routerLink]="['/votacao', v.id]">Quem votou como ›</a> }
                                  </div>
                                  @if (v.positions && !v.unanimous && !v.here) { <vp-vote-bar variant="parties" [positions]="v.positions" [parties]="r.parties" /> }
                                </div>
                              }
                            </div>
                          </li>
                        }
                      </ul>
                    }
                  </div>
                }
              } @else {
                <p class="h"><b>{{ g.name }}</b>@if (g.note) { <span class="nt">{{ g.note }}</span> }@if (g.when) { <span class="nt nd">{{ g.when }}</span> }</p>
              }
            </li>
          }
        </ol>
        @if (r.others.length) {
          <div class="others">
            <p>Fases com um nome que a regra do percurso não conhece (sem etapa):</p>
            <ul class="evs">
              @for (e of r.others; track $index) { <li><span class="d">{{ range(e.from, e.to) }}</span><div>{{ e.fase }}@if (e.n > 1) { <span class="x">×{{ e.n }}</span> }</div></li> }
            </ul>
          </div>
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; container-type: inline-size; }
    /* --dc: the dates column left of the dots (0 when narrow). */
    .steps { --dc: 112px; list-style: none; margin: 14px 0 0; padding: 0; }
    .steps > li { position: relative; padding: 0 0 16px calc(var(--dc) + 30px); }
    .steps > li::before { content: ''; position: absolute; left: calc(var(--dc) + 8px); top: 20px; bottom: 0; width: 2px; background: var(--line); }
    .when { position: absolute; left: 0; top: 4px; width: calc(var(--dc) - 14px); font-size: 13px; font-weight: 600; line-height: 1.35; color: var(--muted); font-variant-numeric: tabular-nums; }
    .nd { display: none; }
    @container (max-width: 600px) { .steps { --dc: 0px; } .when { display: none; } .nd { display: inline; } }
    .steps > li:last-child::before { display: none; }
    .steps > li.done::before { background: var(--green-2); }
    .dot { position: absolute; left: var(--dc); top: 3px; width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--line-strong); background: var(--surface); box-sizing: border-box; }
    li.done .dot { background: var(--green-2); border-color: var(--green-2); }
    li.now .dot { border-color: var(--green); box-shadow: 0 0 0 4px var(--green-soft); }
    li.ok .dot { background: var(--pos-f); border-color: var(--pos-f); }
    li.no .dot { background: var(--pos-c); border-color: var(--pos-c); }
    li.stop .dot { background: var(--muted); border-color: var(--muted); }
    li.never, li.todo { color: var(--muted); }
    li.never .dot { border-style: dashed; }
    /* A stage: its name and dates on one line; the line opens what happened in it (a chevron that turns, at the right). */
    .h, .ph-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin: 0; }
    .h b, .ph-h b { font-size: 16px; }
    li.never b, li.todo b { font-weight: 500; }
    .nt { font-size: 13px; color: var(--muted); }
    .ph-h { cursor: pointer; align-items: center; }
    .ph-h:hover b { color: var(--green); }
    .ph-h .caret { margin-left: 0; }
    @media (max-width: 560px) { .ph-h .caret.lrow-chev { min-width: 44px; min-height: 44px; margin: -9px 0 -9px -4px; background: none; color: var(--muted); } }
    .in { display: grid; gap: 8px; margin-top: 10px; }
    .sub { margin: 6px 0 0; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
    .cm { display: grid; gap: 6px; min-width: 0; }
    /* The committee table: a quiet table, one square per party in the parties' order (docs/design.md §7.5). */
    .mx { width: 100%; border-collapse: collapse; font-size: 14px; color: var(--ink); }
    .mx thead th { padding: 4px 6px; border-bottom: 1px solid var(--line-strong); font-size: 12px; font-weight: 600; color: var(--muted); text-align: left; white-space: nowrap; }
    .mx thead th.p { width: 30px; padding: 4px 1px; text-align: center; }
    .mx td, .mx tbody th { padding: 8px 6px; border-bottom: 1px solid var(--line); vertical-align: middle; text-align: left; }
    .mx .c { font-weight: 400; }
    .mx .cn { display: block; font-weight: 600; overflow-wrap: anywhere; }
    .mx small { display: block; font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
    .mx .ds { color: var(--ink); }
    .mx .r { white-space: nowrap; }
    .mx .r .dt { margin-left: 6px; font-size: 13px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .mx td.p { padding: 8px 1px; text-align: center; }
    .sq { display: inline-block; width: 14px; height: 14px; border-radius: 3px; vertical-align: middle; box-sizing: border-box; }
    .sq.F { background: var(--pos-f); } .sq.C { background: var(--pos-c); } .sq.A { background: var(--pos-a); }
    .sq.M { background: linear-gradient(135deg, var(--pos-f) 50%, var(--pos-c) 50%); }
    .sq.X { border: 1.5px solid var(--line-strong); }
    .sq.n { background: repeating-linear-gradient(45deg, var(--line-strong) 0 1.5px, transparent 1.5px 4px); }
    .ph, .order { display: none; }
    .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 0; font-size: 12px; color: var(--muted); }
    .legend span { display: inline-flex; align-items: center; gap: 5px; }
    .legend .sq { width: 11px; height: 11px; }
    /* Narrow: the squares leave their columns and sit under the committee's name, the parties' order said once above. */
    @container (max-width: 600px) {
      .mx thead th.p, .mx td.p { display: none; }
      .ph { display: flex; gap: 3px; margin-top: 6px; }
      .ph .sq { width: 11px; height: 11px; }
      .order { display: block; margin: 0; font-size: 12px; color: var(--muted); }
      .mx .r { white-space: normal; text-align: right; }
      .mx .r .dt { display: block; margin: 2px 0 0; }
    }
    .evs { list-style: none; margin: 0; padding: 0; font-size: 14px; line-height: 1.45; }
    .evs > li { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 2px 14px; padding: 6px 0; border-bottom: 1px dashed var(--line); }
    .evs .d { color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }
    .evs .x { margin-left: 6px; font-size: 13px; color: var(--muted); }
    @container (max-width: 600px) { .evs > li { grid-template-columns: minmax(0, 1fr); } }
    .vt { display: grid; gap: 6px; margin: 6px 0 2px; }
    .vl { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 13px; color: var(--muted); }
    .open { margin-left: auto; font-weight: 600; text-decoration: none; }
    .open:hover { text-decoration: underline; }
    .others { font-size: 13px; color: var(--muted); }
    .others p { margin: 8px 0 4px; }
  `
})
export class PercursoComponent {
  /** Official IniId. */
  readonly iniId = input.required<string>();
  /** Its stage, as the lists show it: the stage reached and how it ended. */
  readonly stage = input.required<Stage>();
  /** The vote this page is about (/votacao/:id): in the route it says «esta votação» instead of repeating its bar. */
  readonly shownVote = input<string | null>(null);

  readonly ROWS = ROWS;
  /** The stages whose open state was flipped from its default (open where it is, or where there is a vote). */
  private readonly flipped = signal<ReadonlySet<string>>(new Set());
  isOpen(g: { key: string; open: boolean }): boolean { return g.open !== this.flipped().has(g.key); }
  flip(key: string): void {
    const next = new Set(this.flipped());
    if (!next.delete(key)) next.add(key);
    this.flipped.set(next);
  }
  private readonly file = toSignal(inject(PercursoService).file$);
  private readonly votes = toSignal(inject(VotesService).file$);
  /** The votes that have a page of their own (first-reading votes, votes.json). */
  private readonly votePages = computed(() => new Set((this.votes()?.votes ?? []).map(v => v.id)));
  /** This initiative's rapporteurs (none in files built before they were read). */
  private readonly rapporteurs = computed(() => this.file()?.initiatives[this.iniId()]?.rel ?? []);
  /** deputies.json, read only when there is a rapporteur to link: a name opens a deputy page only by its official id. */
  private readonly deputiesService = inject(DeputiesService);
  private readonly deputies = toSignal(toObservable(computed(() => this.rapporteurs().length > 0))
    .pipe(switchMap(has => has ? this.deputiesService.file$ : of(null))));
  private readonly deputyPages = computed(() => new Set((this.deputies()?.deputies ?? []).map(d => String(d.id))));

  /** The stages whose committee table shows every row. */
  readonly all = signal<ReadonlySet<string>>(new Set());
  toggle(key: string): void {
    const next = new Set(this.all());
    if (!next.delete(key)) next.add(key);
    this.all.set(next);
  }
  shownRows(g: { key: string; rows: CommitteeRow[] }): CommitteeRow[] {
    return this.all().has(g.key) ? g.rows : g.rows.slice(0, ROWS);
  }

  readonly date = ptDate;
  readonly range = range;
  readonly short = shortCommittee;
  abbr(p: string): string { return p === 'CDS-PP' ? 'CDS' : p; }
  sq(p: Position | null | undefined): string { return p ?? 'n'; }
  word(p: Position | null | undefined): string { return p ? POSITION_LABEL[p] : 'não consta da linha oficial'; }

  readonly route = computed(() => {
    const f = this.file();
    const ini = f?.initiatives[this.iniId()];
    if (!f || !ini) return null;
    const s = this.stage();
    const keys = f.routes[ini.r] ?? [];
    const positions = (pos: string | null): Positions => pos ? Object.fromEntries(f.parties.map((p, k) => [p, pos[k] === '-' ? null : pos[k] as Position])) : null;
    const pages = this.votePages();
    const phases = (events: PercursoEvent[]): Phase[] => {
      const out: Phase[] = [];
      for (const e of events) {
        const votes = e[3].map(([id, result, pos, unanime]): ShownVote => ({
          id, result, unanimous: unanime === 1, here: id === this.shownVote(), page: id !== this.shownVote() && pages.has(id), positions: positions(pos)
        }));
        const same = out.find(p => p.fase === e[1]);
        if (same) { same.n++; same.to = e[0] ?? same.to; same.votes.push(...votes); }
        else out.push({ fase: e[1], from: e[0], to: e[0], n: 1, votes });
      }
      return out;
    };
    // The rapporteurs sit in the committee stage (on a route without one, in the stage its committee phases count in: the first).
    const relAt = Math.max(0, keys.indexOf('comissao'));
    const dPages = this.deputyPages();
    const rel = this.rapporteurs().map(([id, name, party, committee]) => ({ committee, p: { id, name, party, page: !!id && dPages.has(id) } }));
    const rows = (events: PercursoEvent[], withRel: boolean): CommitteeRow[] => {
      const votes = events.flatMap(e => (e[4] ?? []).map(([id, result, pos, unanime, committee, description, date]) => ({
        id, committee, vote: { result, unanimous: unanime === 1, positions: positions(pos), description, date: date ?? e[0] }
      }))).sort((a, b) => (a.vote.date ?? '').localeCompare(b.vote.date ?? ''));
      const named = new Set<string | null>();
      const out: CommitteeRow[] = votes.map(v => {
        const first = !named.has(v.committee);
        named.add(v.committee);
        return { key: v.id, committee: v.committee, vote: v.vote, rel: withRel && first ? rel.filter(r => r.committee === v.committee).map(r => r.p) : [] };
      });
      if (withRel) {
        // Committees with a rapporteur and no vote in this stage: after the votes, in the file's order.
        for (const r of rel) {
          if (named.has(r.committee)) continue;
          named.add(r.committee);
          out.push({ key: `rel:${r.committee}`, committee: r.committee, vote: null, rel: rel.filter(x => x.committee === r.committee).map(x => x.p) });
        }
      }
      return out;
    };
    const groups = keys.map((key, k) => {
      const events = ini.e.filter(e => e[2] === k);
      const state = stepState(k, s);
      const dated = events.map(e => e[0]).filter((d): d is string => !!d);
      const from = dated[0] ?? null, to = dated.at(-1) ?? null;
      // The state in words beside the name; the dates on their own (the column left of the dots, or after the name when narrow).
      const note = state === 'never' ? 'não chegou a esta etapa' : state === 'todo' ? 'ainda não' : k === s.i ? s.label : '';
      const when = state === 'never' || state === 'todo' || !from ? '' : range(from, to);
      const ph = phases(events);
      const rs = rows(events, k === relAt);
      const voted = rs.filter(r => r.vote).length;
      // Open: where it is (or ended), and every stage with a vote in it.
      const open = k === s.i || voted > 0 || ph.some(p => p.votes.length);
      return { key, name: f.stages[key] ?? key, state, note, when, phases: ph, rows: rs, voted, committees: new Set(rs.map(r => r.committee)).size, open, events };
    });
    const dated = ini.e.map(e => e[0]).filter((d): d is string => !!d);
    return {
      parties: f.parties, groups, count: ini.e.length, committeeCount: ini.e.reduce((t, e) => t + (e[4]?.length ?? 0), 0),
      from: dated[0] ?? null, to: dated.at(-1) ?? null,
      others: phases(ini.e.filter(e => e[2] < 0)), otherEvents: ini.e.filter(e => e[2] < 0)
    };
  });

  readonly items = computed((): ReceiptItem[] => {
    const f = this.file(), r = this.route(), s = this.stage();
    if (!f || !r) return [];
    const all = [...r.groups.flatMap(g => g.events), ...r.otherEvents];
    return [
      { label: 'Etapas e fases', value: r.groups.map(g => `${g.name}: ${g.events.length ? g.events.map(e => `${ptDate(e[0])} ${e[1]}`).join('; ') : g.note}`).join('\n'), src: f.src },
      { label: 'Onde está', value: `${s.label}\nEtapa ${s.i + 1} de ${s.n}`, src: f.src },
      { label: 'Posição de cada partido em cada votação', value: 'Lida da linha oficial de cada votação (Votacao[].detalhe).', src: f.voteSrc },
      ...(f.committeeVoteSrc && r.committeeCount ? [{
        label: 'Votações na comissão', src: f.committeeVoteSrc,
        value: all.flatMap(e => (e[4] ?? []).map(([, result, , , committee, description, date]) =>
          `${ptDate(date ?? e[0])} ${committee ?? ''}: ${result ?? 'sem resultado no ficheiro'}${description ? ` (${description})` : ''}`)).join('\n')
      }] : []),
      ...(f.rapporteurSrc && this.rapporteurs().length ? [{
        label: 'Relatores', src: f.rapporteurSrc,
        value: this.rapporteurs().map(([, name, party, committee]) => `${name}${party ? ` (${party})` : ''}${committee ? `, ${committee}` : ''}`).join('\n')
      }] : [])
    ];
  });
}

/** «Comissão de Defesa Nacional» → «Defesa Nacional»: the table's column already says it is a committee. */
function shortCommittee(c: string | null): string {
  return c ? c.trim().replace(/^Comissão (de |da |do |dos |das |para (a |o )?)?/i, '').replace(/^./, x => x.toUpperCase()) : 'Comissão não indicada';
}
