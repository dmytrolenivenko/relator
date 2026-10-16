import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, RouterLink } from '@angular/router';
import { ActivityService } from '../../core/activity.service';
import { VotesService } from '../../core/votes.service';

type Tab = 'votacoes' | 'iniciativas';

/**
 * "Parlamento": /votacoes and /iniciativas as two tabs of one section. Each keeps its own address, so every
 * link and shared filter that points at one still works. Switching tabs keeps the filters that mean the same
 * thing on both lists: theme, search, signing deputy, author, order, "laws only" (?tipo=leis here, ?tipo=lei
 * there) and "approved in the final overall vote". Month and dates do not go across:
 * on /votacoes they are the vote's date, on /iniciativas the date the initiative came in.
 */
@Component({
  selector: 'vp-parliament-tabs',
  standalone: true,
  imports: [RouterLink],
  template: `
    <h1>Parlamento <span class="sub">· {{ tab() === 'votacoes' ? 'Votações' : 'Iniciativas' }}</span></h1>
    <!-- Two wide tabs, half the width each, with the total of each list (the same number as its lede). -->
    <nav class="tabs" aria-label="Parlamento">
      <a routerLink="/votacoes" [queryParams]="toVotes()" [class.on]="tab() === 'votacoes'" [attr.aria-current]="tab() === 'votacoes' ? 'page' : null">
        Votações @if (votes() != null) { <span class="n">{{ votes() }}</span> }
      </a>
      <a routerLink="/iniciativas" [queryParams]="toInitiatives()" [class.on]="tab() === 'iniciativas'" [attr.aria-current]="tab() === 'iniciativas' ? 'page' : null">
        Iniciativas @if (initiatives() != null) { <span class="n">{{ initiatives() }}</span> }
      </a>
    </nav>
  `,
  styles: `
    :host { display: grid; gap: 16px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; line-height: 1.05; }
    h1 .sub { color: var(--muted); font-weight: 400; }
    .tabs { display: flex; border-bottom: 2px solid var(--line); }
    .tabs a { flex: 1; display: flex; justify-content: center; align-items: baseline; gap: 8px; padding: 14px 8px 12px; margin-bottom: -2px;
      border-bottom: 4px solid transparent; font-size: 20px; font-weight: 600; color: var(--muted); text-decoration: none; }
    .tabs a:hover { color: var(--green); background: var(--green-soft); }
    .tabs a.on { color: var(--green); border-bottom-color: var(--green); }
    .n { font-weight: 400; font-variant-numeric: tabular-nums; }
    .on .n { opacity: .8; }
    @media (max-width: 560px) { .tabs a { font-size: 16px; padding: 12px 6px 10px; } }
  `
})
export class ParliamentTabsComponent {
  readonly tab = input.required<Tab>();
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { initialValue: {} as Params });
  // Both pages already load both files (Votações reads the signers from activity.json, Iniciativas each vote).
  private readonly votesFile = toSignal(inject(VotesService).file$);
  private readonly activityFile = toSignal(inject(ActivityService).file$);
  readonly votes = computed(() => this.votesFile()?.votes.length);
  readonly initiatives = computed(() => { const f = this.activityFile(); return f ? Object.keys(f.initiatives ?? {}).length : undefined; });

  /** The same keys on both lists. */
  private readonly common = computed(() => pick(this.params(), ['tema', 'q', 'deputado', 'ordem']));

  // The tab already open keeps every filter it has; the other one gets the common ones.
  readonly toVotes = computed(() => {
    const p = this.params();
    if (this.tab() === 'votacoes') return p;
    // The author is ?partido= on /iniciativas, ?autor= on /votacoes (where ?partido= is how a party voted).
    return { ...this.common(), autor: p['partido'] ?? null, resultado: finalApproved(p), tipo: p['tipo'] === 'leis' ? 'lei' : null };
  });

  readonly toInitiatives = computed(() => {
    const p = this.params();
    if (this.tab() === 'iniciativas') return p;
    return { ...this.common(), partido: p['autor'] ?? null, resultado: finalApproved(p), tipo: p['tipo'] === 'lei' ? 'leis' : null };
  });
}

/** "Aprovados na votação final global" is a filter of both lists. */
function finalApproved(p: Params): string | null {
  return p['resultado'] === 'final-aprovado' ? 'final-aprovado' : null;
}

function pick(p: Params, keys: string[]): Params {
  return Object.fromEntries(keys.map(k => [k, p[k] ?? null]));
}
