import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/data/influence.service';
import { SourceRef } from '../../core/models/party.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { GOVERNMENT_PARTIES } from '../../core/site/government';
import { ListRow } from '../../shared/list-row/list-row';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { SwitchComponent } from '../../shared/switch.component';
import { lawRow } from '../influencia/law-row';
import { lawsOf } from '../influencia/laws';
import { todayIso } from '../influencia/influencia.util';
import { ptDate } from '../votes/vote-receipts';
import { voteRow } from '../votes/vote-row';
import { CLOSE_SEATS, voteHook } from './vote-hook';
import { MoreComponent } from '../../shared/ui/more.component';

type View = 'tudo' | 'votacoes' | 'abertas' | 'contra';
/** Rows shown first, and how many more each «Mostrar mais» adds. */
const STEP = 6;
/** The hook that marks a law approved with the Government's parties against (vote-hook.ts, rule 1). */
const AGAINST = `Aprovada com ${GOVERNMENT_PARTIES.join(' e ')} contra`;

/**
 * «O Parlamento agora» (03-12-2026; it replaced «Hoje no Parlamento» and «Últimas votações», side by side): one list of the Parliament's
 * own rows (vp-list-row, docs/design.md §7.3), so a law reads the same here as on /votacoes: the simple title closed, «Na prática», the
 * vote bar and who voted what once opened. First the laws open to public comment (closing soonest), then the newest votes. Each vote
 * can carry a hook by a fixed rule (vote-hook.ts). Six rows, «Mostrar mais» adds six in place, then the full lists.
 * Reads summary.json (the 24 newest votes) and influencia.json (consultations; a missing file just leaves them out).
 */
@Component({
  selector: 'vp-home-now',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, RouterLink, SourceChipComponent, ListRowComponent, SwitchComponent],
  template: `
    <vp-section-head id="now-title" title="O Parlamento agora" [src]="receipts()" srcTitle="O Parlamento agora" />
    <vp-switch [options]="options()" [value]="view()" label="Mostrar" (pick)="pick($any($event))" />
    <div class="ltab">
      <ol class="lrows">
        @for (r of shown(); track r.key) {
          <li><vp-list-row [row]="r" [parties]="parties()" [open]="opened() === r.key" (toggle)="opened.set(opened() === r.key ? null : r.key)" /></li>
        } @empty {
          <li class="empty">{{ view() === 'contra' ? 'Nenhuma das votações mais recentes foi aprovada com o voto contra dos partidos do Governo.' : 'Nada para mostrar.' }}</li>
        }
      </ol>
    </div>
    @if (rows().length > shown().length) {
      <div class="more-go"><vp-more [shown]="shown().length" [total]="rows().length" [step]="step" (more)="limit.set(limit() + step)" /></div>
    } @else if (view() === 'abertas') {
      <div class="more-go"><vp-more link="/em-discussao" [total]="null" [noun]="['lei em discussão', 'leis em discussão']" /></div>
    } @else {
      <div class="more-go"><vp-more link="/votacoes" [query]="{ tipo: 'todas' }" [total]="null" [noun]="['votação', 'votações']" /></div>
    }
  `,
  styles: `
    :host { display: grid; gap: 8px; min-width: 0; }
    .section-note { margin: 0; }
    .empty { list-style: none; padding: 14px 0; color: var(--muted); }
    .more-go { display: grid; margin-top: 8px; }
  `
})
export class HomeNowComponent {
  /** The newest votes, newest first (summary.json latestVotes: the rows of votes.json, duplicates already out). */
  readonly votes = input.required<Vote[]>();
  /** Party codes in the official order (the vote bar). */
  readonly parties = input.required<string[]>();
  /** Seats per party today (parties.json), for «Só N lugares de diferença». */
  readonly seats = input.required<Record<string, number>>();
  /** How summary.json chose the votes. */
  readonly src = input.required<SourceRef>();

  private readonly influence = toSignal(inject(InfluenceService).optional$);
  private readonly today = todayIso();
  readonly step = STEP;

  /** Laws open to public comment today, closing soonest first (Em discussão's own rows). */
  readonly openRows = computed<ListRow[]>(() => {
    const f = this.influence();
    if (!f) return [];
    return lawsOf(f, this.today)
      .filter(l => l.consultation?.state === 'Aberta' && !!l.consultation.to && !l.stage?.end)
      .sort((a, b) => a.consultation!.to!.localeCompare(b.consultation!.to!))
      .map(l => lawRow(l, false));
  });

  /** The votes as rows of /votacoes, each with its hook. */
  readonly voteRows = computed<ListRow[]>(() => {
    const seats = this.seats();
    // The date is the one of the state shown (the last step: a final global vote, the redação final…), not the day of the first-reading vote.
    return this.votes()
      .map(v => { const r = voteRow(v); r.kicker.hook = voteHook(v, seats); r.date = v.stage?.date ?? r.date; return r; })
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  });
  readonly againstRows = computed(() => this.voteRows().filter(r => r.kicker.hook?.text === AGAINST));

  readonly view = signal<View>('tudo');
  readonly limit = signal(STEP);
  readonly opened = signal<string | null>(null);
  pick(v: View): void { this.view.set(v); this.limit.set(STEP); this.opened.set(null); }

  readonly options = computed(() => [
    { key: 'tudo', label: 'Tudo' },
    { key: 'votacoes', label: 'Votações', count: this.voteRows().length },
    ...(this.openRows().length ? [{ key: 'abertas', label: 'Abertas à tua opinião', count: this.openRows().length }] : []),
    { key: 'contra', label: `Aprovadas com ${GOVERNMENT_PARTIES.join(' e ')} contra`, count: this.againstRows().length }
  ]);

  readonly rows = computed<ListRow[]>(() => {
    switch (this.view()) {
      case 'votacoes': return this.voteRows();
      case 'abertas': return this.openRows();
      case 'contra': return this.againstRows();
      // Newest first, consultations and votes mixed (stable sort: on the same day the consultation stays first).
      default: return [...this.openRows(), ...this.voteRows()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
    }
  });
  readonly shown = computed(() => this.rows().slice(0, this.limit()));
  readonly nextCount = computed(() => Math.min(STEP, this.rows().length - this.shown().length));

  readonly receipts = computed<ReceiptItem[]>(() => {
    const out: ReceiptItem[] = [];
    const f = this.influence();
    if (f) out.push({ label: 'Abertas à tua opinião hoje', value: String(this.openRows().length), src: { ...f.src.consultations, rule: `Consultas públicas abertas a ${ptDate(this.today)} (data de início até hoje, data de fim a partir de hoje), de iniciativas ainda sem fim; a que fecha mais cedo primeiro.` } });
    out.push({ label: 'Votações mais recentes', value: String(this.votes().length), src: this.src() });
    out.push({ label: 'Aprovadas com os partidos do Governo contra', value: String(this.againstRows().length), src: { ...this.src(), rule: `«Aprovada com ${GOVERNMENT_PARTIES.join(' e ')} contra»: aprovada com o voto contra de ${GOVERNMENT_PARTIES.join(' e ')}, os partidos do Governo (posição de cada partido na linha oficial da votação). «Só N lugares de diferença»: menos de ${CLOSE_SEATS} lugares entre a favor e contra, pelos lugares de cada partido hoje. «Unanimidade»: todos a favor.` } });
    return out;
  });
}
