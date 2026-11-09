import { Component, computed, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { DeputiesService } from '../../core/deputies.service';
import { PercursoEvent, Stage } from '../../core/models/activity.models';
import { Position } from '../../core/models/vote.models';
import { PercursoService } from '../../core/percurso.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VotesService } from '../../core/votes.service';
import { VoteBarComponent } from '../votes/vote-bar.component';
import { ptDate } from '../votes/vote-receipts';

type StepState = 'done' | 'now' | 'ok' | 'no' | 'stop' | 'todo' | 'never';

interface ShownVote { id: string; result: string | null; unanimous: boolean; positions: Record<string, Position | null> | null; page: boolean; above: boolean }
interface ShownCommitteeVote {
  id: string; result: string | null; unanimous: boolean; positions: Record<string, Position | null> | null;
  committee: string | null; description: string | null; date: string | null;
}
interface ShownEvent { date: string | null; fase: string; votes: ShownVote[]; committee: ShownCommitteeVote[] }

/**
 * The whole route of one initiative (percurso.json): its stages from top to bottom, each with its dates and, one tap
 * away, every official phase in it with its votes and how each group voted. Under the card on /iniciativa/:id and
 * /votacao/:id. The stage reached and how it ended come from the initiative's stage (the same as in the lists).
 * Each phase also shows its committee votes (e[4]: labelled, with the committee's name and official description, each group's
 * position in words, no deputy counts, no vote page), and the committee stage its rapporteurs (`rel`). Both are absent in
 * files built before they were read: the route then shows as before.
 */
@Component({
  selector: 'vp-percurso',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, SourceChipComponent, VoteBarComponent],
  template: `
    @if (route(); as r) {
      <section class="pc" aria-labelledby="pc-h">
        <div class="hd">
          <h2 id="pc-h">Percurso</h2>
          <vp-src [items]="items()" title="Percurso" />
        </div>
        <p class="sub">{{ r.count }} {{ r.count === 1 ? 'fase' : 'fases' }} no ficheiro oficial@if (r.from) {, de {{ date(r.from) }} a {{ date(r.to) }}}.</p>
        <ol class="steps">
          @for (g of r.groups; track g.key) {
            <li [class]="g.state">
              <span class="dot" aria-hidden="true"></span>
              <div class="h">
                <b>{{ g.name }}</b>
                <span>{{ g.note }}</span>
              </div>
              @if (g.rel.length) {
                <ul class="rel">
                  @for (p of g.rel; track $index) {
                    <li>Relator:
                      @if (p.page) { <a [routerLink]="['/deputado', p.id]">{{ p.name }}</a> } @else { {{ p.name }} }@if (p.party) { ({{ p.party }})}
                      @if (p.committee) { <small>{{ p.committee }}</small> }
                    </li>
                  }
                </ul>
              }
              @if (g.events.length) {
                <details [open]="g.open">
                  <summary>{{ g.events.length }} {{ g.events.length === 1 ? 'fase oficial' : 'fases oficiais' }}</summary>
                  <ul class="evs">
                    @for (e of g.events; track $index) {
                      <li>
                        <span class="d">{{ date(e.date) }}</span> · {{ e.fase }}
                        @for (v of e.votes; track v.id) {
                          <div class="vt">
                            <div class="vl">
                              @if (v.result) { <span class="result" [class.ok]="v.result === 'Aprovado'" [class.no]="v.result === 'Rejeitado'">{{ v.result }}</span> }
                              @if (v.above) { <span>a votação acima</span> }
                              @else if (v.unanimous) { <span>Marcada como unânime no ficheiro oficial</span> }
                              <!-- The vote's page repeats this page (title, summary, this same route); only a split vote has more there
                                   (each party's column and the deputies who voted apart). A unanimous one has nothing to add: no link. -->
                              @if (v.page && !v.unanimous) { <a class="open" [routerLink]="['/votacao', v.id]">Quem votou como ›</a> }
                            </div>
                            @if (v.positions && !v.unanimous && !v.above) { <vp-vote-bar [positions]="v.positions" [parties]="r.parties" /> }
                          </div>
                        }
                        <ng-container *ngTemplateOutlet="committee; context: { $implicit: e, parties: r.parties }" />
                      </li>
                    }
                  </ul>
                </details>
              }
            </li>
          }
        </ol>
        @if (r.others.length) {
          <div class="others">
            <p>Fases com um nome que a regra do percurso não conhece (sem etapa):</p>
            <ul class="evs">
              @for (e of r.others; track $index) {
                <li><span class="d">{{ date(e.date) }}</span> · {{ e.fase }}<ng-container *ngTemplateOutlet="committee; context: { $implicit: e, parties: r.parties }" /></li>
              }
            </ul>
          </div>
        }
      </section>
    }
    <!-- The committee votes of one phase: labelled as such, with the committee's name and the official description word for word;
         each group's position in words (vp-vote-bar groups: no plenary seats). No vote page: they are not on /votacoes. -->
    <ng-template #committee let-e let-parties="parties">
      @for (v of e.committee; track v.id) {
        <div class="vt cv">
          <div class="vl">
            <span class="k">Votação na comissão</span>
            @if (v.result) { <span class="result" [class.ok]="v.result === 'Aprovado'" [class.no]="v.result === 'Rejeitado'">{{ v.result }}</span> }
            @if (v.unanimous) { <span>Marcada como unânime no ficheiro oficial; a linha oficial está abaixo</span> }
            @if (v.date && v.date !== e.date) { <span>{{ date(v.date) }}</span> }
          </div>
          @if (v.committee) { <p class="cn">{{ v.committee }}</p> }
          @if (v.description) { <p class="ds">{{ v.description }}</p> }
          @if (v.positions) { <vp-vote-bar [positions]="v.positions" [parties]="parties" [groups]="true" /> }
        </div>
      }
    </ng-template>
  `,
  styles: `
    :host { display: block; min-width: 0; container-type: inline-size; }
    .pc { display: grid; gap: 4px; }
    .hd { display: flex; align-items: baseline; gap: 12px; }
    h2 { margin: 0; font-size: 20px; }
    .sub { margin: 0 0 12px; font-size: 13px; color: var(--muted); }
    .steps { list-style: none; margin: 0; padding: 0; }
    .steps > li { position: relative; padding: 0 0 18px 30px; }
    .steps > li::before { content: ''; position: absolute; left: 8px; top: 20px; bottom: 0; width: 2px; background: var(--line); }
    .steps > li:last-child::before { display: none; }
    .steps > li.done::before { background: var(--green-2); }
    .dot { position: absolute; left: 0; top: 3px; width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--line-strong); background: var(--surface); box-sizing: border-box; }
    li.done .dot { background: var(--green-2); border-color: var(--green-2); }
    li.now .dot { border-color: var(--green); box-shadow: 0 0 0 4px var(--green-soft); }
    li.ok .dot { background: var(--pos-f); border-color: var(--pos-f); }
    li.no .dot { background: var(--pos-c); border-color: var(--pos-c); }
    li.stop .dot { background: var(--muted); border-color: var(--muted); }
    li.never, li.todo { color: var(--muted); }
    li.never .dot { border-style: dashed; }
    .h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; }
    .h b { font-size: 15.5px; }
    li.never .h b, li.todo .h b { font-weight: 500; }
    .h span { font-size: 12.5px; color: var(--muted); }
    details { margin-top: 2px; }
    summary { cursor: pointer; font-size: 13px; color: var(--green); font-weight: 600; }
    .evs { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 8px; font-size: 13.5px; line-height: 1.45; }
    .d { color: var(--muted); font-variant-numeric: tabular-nums; }
    .vt { display: grid; gap: 6px; margin: 6px 0 4px; }
    .vl { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 13px; color: var(--muted); }
    .open { margin-left: auto; font-weight: 600; text-decoration: none; }
    .open:hover { text-decoration: underline; }
    .others { font-size: 13px; color: var(--muted); }
    .others p { margin: 8px 0 0; }
    /* A committee vote: a quiet rule on its left, so it never reads as the plenary's. */
    .cv { padding-left: 10px; border-left: 2px solid var(--line); }
    .cv .k { color: var(--ink); font-weight: 600; }
    .cn, .ds { margin: 0; font-size: 13px; }
    .cn { color: var(--muted); }
    .ds { overflow-wrap: anywhere; }
    .rel { list-style: none; margin: 2px 0 0; padding: 0; display: grid; gap: 2px; font-size: 13.5px; }
    .rel small { color: var(--muted); font-size: 12.5px; margin-left: 4px; }
  `
})
export class PercursoComponent {
  /** Official IniId. */
  readonly iniId = input.required<string>();
  /** Its stage, as the lists show it: the stage reached and how it ended. */
  readonly stage = input.required<Stage>();
  /** The vote the page already shows above the route (the card's first-reading vote): here only its result. */
  readonly shownVote = input<string | null>(null);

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

  readonly date = ptDate;

  readonly route = computed(() => {
    const f = this.file();
    const ini = f?.initiatives[this.iniId()];
    if (!f || !ini) return null;
    const s = this.stage();
    const keys = f.routes[ini.r] ?? [];
    const positions = (pos: string | null) => pos ? Object.fromEntries(f.parties.map((p, k) => [p, pos[k] === '-' ? null : pos[k] as Position])) : null;
    const shown = (e: PercursoEvent): ShownEvent => ({
      date: e[0], fase: e[1],
      votes: e[3].map(([id, result, pos, unanime]) => ({
        id, result, unanimous: unanime === 1, above: id === this.shownVote(), page: id !== this.shownVote() && this.votePages().has(id),
        positions: positions(pos)
      })),
      committee: (e[4] ?? []).map(([id, result, pos, unanime, committee, description, date]) => ({
        id, result, unanimous: unanime === 1, positions: positions(pos), committee, description, date
      }))
    });
    // The rapporteurs sit in the committee stage (on a route without one, in the stage its committee phases count in: the first).
    const relAt = Math.max(0, keys.indexOf('comissao'));
    const pages = this.deputyPages();
    const rel = this.rapporteurs().map(([id, name, party, committee]) => ({ id, name, party, committee, page: !!id && pages.has(id) }));
    const endState: StepState = s.end === 'publicada' ? 'ok' : s.end === 'rejeitada' || s.end === 'nao-admitida' ? 'no' : s.end ? 'stop' : 'now';
    const groups = keys.map((key, k) => {
      const events = ini.e.filter(e => e[2] === k).map(shown);
      const state: StepState = k < s.i ? 'done' : k === s.i ? endState : s.end ? 'never' : 'todo';
      const from = events[0]?.date ?? null, to = events.at(-1)?.date ?? null;
      const note = state === 'never' ? 'não chegou a esta etapa'
        : state === 'todo' ? 'ainda não'
        : k === s.i ? [s.label, from ? range(from, to) : null].filter(Boolean).join(' · ')
        : from ? range(from, to) : '';
      // Open: where it is (or ended), and every stage with a vote in it.
      const open = k === s.i || events.some(e => e.votes.length || e.committee.length);
      return { key, name: f.stages[key] ?? key, state, note, events, open, rel: k === relAt ? rel : [] };
    });
    const dated = ini.e.map(e => e[0]).filter((d): d is string => !!d);
    return {
      parties: f.parties, groups, count: ini.e.length, committeeCount: ini.e.reduce((t, e) => t + (e[4]?.length ?? 0), 0),
      from: dated[0] ?? null, to: dated.at(-1) ?? null,
      others: ini.e.filter(e => e[2] < 0).map(shown)
    };
  });

  readonly items = computed((): ReceiptItem[] => {
    const f = this.file(), r = this.route(), s = this.stage();
    if (!f || !r) return [];
    return [
      { label: 'Etapas e fases', value: r.groups.map(g => `${g.name}: ${g.events.length ? g.events.map(e => `${ptDate(e.date)} ${e.fase}`).join('; ') : g.note}`).join('\n'), src: f.src },
      { label: 'Onde está', value: `${s.label}\nEtapa ${s.i + 1} de ${s.n}`, src: f.src },
      { label: 'Posição de cada partido em cada votação', value: 'Lida da linha oficial de cada votação (Votacao[].detalhe).', src: f.voteSrc },
      ...(f.committeeVoteSrc && r.committeeCount ? [{
        label: 'Votações na comissão', src: f.committeeVoteSrc,
        value: [...r.groups.flatMap(g => g.events), ...r.others].flatMap(e => e.committee.map(v =>
          `${ptDate(v.date)} ${v.committee ?? ''}: ${v.result ?? 'sem resultado no ficheiro'}${v.description ? ` (${v.description})` : ''}`)).join('\n')
      }] : []),
      ...(f.rapporteurSrc && this.rapporteurs().length ? [{
        label: 'Relatores', src: f.rapporteurSrc,
        value: this.rapporteurs().map(([, name, party, committee]) => `${name}${party ? ` (${party})` : ''}${committee ? `, ${committee}` : ''}`).join('\n')
      }] : [])
    ];
  });
}

function range(from: string, to: string | null): string {
  return !to || to === from ? ptDate(from) : `${ptDate(from)} a ${ptDate(to)}`;
}
