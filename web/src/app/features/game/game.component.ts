import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TermComponent } from '../../core/glossary/term.component';
import { Position, Vote } from '../../core/models/vote.models';
import { PartiesService } from '../../core/parties.service';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ANSWER_LABEL, Answer, PartyScore, Played, SCORE_RULE, points, score } from '../../core/scoring';
import { VotesService } from '../../core/votes.service';
import { NO_THEME as NO_THEME_LABEL, POSITION_LABEL, authorsText, ptDate, voteItems } from '../votes/vote-receipts';

type Step = 'setup' | 'play' | 'results';

/** Value of the theme filter for votes with no competent committee. */
const NO_THEME = 'none';

/** Published with the pool, so anyone can pick the same questions by hand. */
const PICK_RULE =
  'Escolha das perguntas: as votações do período são ordenadas da mais recente para a mais antiga (na mesma data, pelo número de votação, do maior para o menor), ' +
  'e escolhe-se a posição arredondada para baixo de k × N ÷ P, para k = 0, 1, … P − 1 (N votações, P perguntas): a primeira é a mais recente. ' +
  'Sem sorteio: as mesmas escolhas dão sempre as mesmas perguntas.';

/** Each initiative type as the official glossary writes it; a type not listed here is shown plain. */
const TYPE_TERM: Record<string, string> = {
  'Projeto de Lei': 'Projeto de Lei',
  'Projeto de Resolução': 'Projeto de resolução',
  'Proposta de Lei': 'Proposta de Lei',
  'Proposta de Resolução': 'Proposta de resolução'
};


/** Items at equal intervals, starting with the first: spread over the whole period, not just the latest weeks. */
function spread<T>(items: T[], count: number): T[] {
  if (count >= items.length) return [...items];
  return Array.from({ length: count }, (_, k) => items[Math.floor((k * items.length) / count)]);
}

/** "Vota tu": answer real first-reading votes, see which groups voted like you. */
@Component({
  selector: 'vp-game',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, SourceChipComponent, TermComponent, CheckedTagComponent],
  templateUrl: './game.component.html',
  styleUrl: './game.component.css'
})
export class GameComponent {
  readonly file = toSignal(inject(VotesService).file$);
  private readonly partiesFile = toSignal(inject(PartiesService).file$);
  readonly checkedFiles = computed(() => [this.file(), this.partiesFile()]);

  readonly step = signal<Step>('setup');

  // Setup
  readonly withRecommendations = signal(false);
  readonly themes = signal<Set<string>>(new Set()); // empty = every theme
  readonly from = signal<string>('');               // 'YYYY-MM', '' = first month
  readonly to = signal<string>('');                 // 'YYYY-MM', '' = last month
  readonly size = signal<'10' | '20' | 'all'>('10');

  // Play
  readonly questions = signal<Vote[]>([]);
  readonly index = signal(0);
  readonly answers = signal<Answer[]>([]);

  // Results: parties whose question-by-question list is open
  readonly openParties = signal<Set<string>>(new Set());

  readonly noTheme = NO_THEME;
  readonly noThemeLabel = NO_THEME_LABEL;
  readonly scoreRule = SCORE_RULE;
  readonly answerLabel = ANSWER_LABEL;
  readonly positionLabel = POSITION_LABEL;
  readonly date = ptDate;
  readonly authors = authorsText;
  readonly items = voteItems;

  /**
   * Selection rules 1–3 of the README: first reading, not flagged unanimous, laws unless the toggle
   * is on. A vote recorded under several initiatives is asked once.
   */
  private readonly base = computed(() =>
    (this.file()?.votes ?? []).filter(v =>
      !v.unanimous && !v.duplicateOf && !!v.vote.positions && !!v.dates.generalidade &&
      (v.kind === 'lei' || this.withRecommendations())));

  readonly months = computed(() =>
    [...new Set(this.base().map(v => v.dates.generalidade!.slice(0, 7)))].sort());

  /** The chosen months; '' = no month yet. */
  private readonly period = computed(() => ({
    from: this.from() || this.months()[0] || '',
    to: this.to() || this.months().at(-1) || ''
  }));

  readonly periodInverted = computed(() => this.period().from > this.period().to);

  private readonly inPeriod = computed(() => {
    const { from, to } = this.period();
    return this.base().filter(v => {
      const m = v.dates.generalidade!.slice(0, 7);
      return m >= from && m <= to;
    });
  });

  /** Votes per theme in the chosen period and type: themes with none are not offered (whole term while the period is inverted). */
  readonly themeCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const v of this.periodInverted() ? this.base() : this.inPeriod()) {
      const id = v.theme.id ?? NO_THEME;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  });

  /** Every vote matching the setup, most recent first. */
  readonly pool = computed(() => {
    const themes = this.themes();
    return this.inPeriod()
      .filter(v => !themes.size || themes.has(v.theme.id ?? NO_THEME))
      .sort((a, b) => b.dates.generalidade!.localeCompare(a.dates.generalidade!) || Number(b.id) - Number(a.id));
  });

  readonly poolItems = computed((): ReceiptItem[] => {
    const f = this.file();
    if (!f) return [];
    const themes = this.themes();
    const themeNames = !themes.size ? 'todos'
      : [...themes].map(id => id === NO_THEME ? NO_THEME_LABEL : f.themes.find(t => t.id === id)?.name ?? id).join('; ');
    return [{
      label: 'Votações para o Vota tu',
      value: String(this.pool().length),
      src: {
        source: sourceKey(f.sources, 'ar-iniciativas'),
        field: 'IniEventos[] (Fase "Votação na generalidade"), IniDescTipo, Comissao[] (Competente = "S")',
        rule: `Votações na generalidade da legislatura ${f.legislature}, não marcadas como unânimes no campo oficial, cada votação uma só vez, ` +
          `${this.withRecommendations() ? 'projetos e propostas de lei e projetos de resolução' : 'só projetos e propostas de lei'}, ` +
          `temas: ${themeNames}, de ${this.monthLabel(this.from() || this.months()[0])} a ${this.monthLabel(this.to() || this.months().at(-1))}. ` + PICK_RULE
      }
    }];
  });

  readonly current = computed(() => this.questions()[this.index()] ?? null);
  readonly currentAnswer = computed(() => this.answers()[this.index()] ?? null);

  readonly played = computed((): Played[] =>
    this.answers().map((answer, i) => ({ vote: this.questions()[i], answer })));

  readonly result = computed(() => score(this.file()?.parties ?? [], this.played()));

  toggleTheme(id: string): void {
    const next = new Set(this.themes());
    if (next.has(id)) next.delete(id); else next.add(id);
    this.themes.set(next);
  }

  allThemes(): void {
    this.themes.set(new Set());
  }

  /** How many questions the chosen size gives; falls back to all when the pool is smaller. */
  readonly count = computed(() => {
    const n = this.pool().length;
    const size = this.size();
    return size === 'all' ? n : Math.min(Number(size), n);
  });

  /** The option the select shows: the chosen size, or "all" when the pool is not bigger than it. */
  readonly sizeShown = computed(() => {
    const size = this.size();
    return size !== 'all' && this.pool().length <= Number(size) ? 'all' : size;
  });

  start(): void {
    this.questions.set(spread(this.pool(), this.count()));
    this.answers.set([]);
    this.openParties.set(new Set());
    this.index.set(0);
    this.step.set('play');
    scrollTo({ top: 0 });
  }

  answer(a: Answer): void {
    if (this.currentAnswer()) return; // revealed already
    this.answers.update(list => [...list, a]);
  }

  next(): void {
    if (this.index() + 1 < this.questions().length) {
      this.index.update(i => i + 1);
    } else {
      this.finish();
    }
    scrollTo({ top: 0 });
  }

  finish(): void {
    this.step.set('results');
    scrollTo({ top: 0 });
  }

  again(): void {
    this.step.set('setup');
    scrollTo({ top: 0 });
  }

  toggleParty(party: string): void {
    const next = new Set(this.openParties());
    if (next.has(party)) next.delete(party); else next.add(party);
    this.openParties.set(next);
  }

  typeTerm(type: string): string | null {
    return TYPE_TERM[type] ?? null;
  }

  positionOf(v: Vote, party: string): Position | null {
    return v.vote.positions?.[party] ?? null;
  }

  pointsFor(v: Vote, a: Answer, party: string): string {
    const p = points(a, this.positionOf(v, party));
    return p === null ? 'não conta' : p === 1 ? '1 ponto' : `${p} pontos`;
  }

  positionText(v: Vote, party: string): string {
    const p = this.positionOf(v, party);
    return p ? POSITION_LABEL[p] : 'Não consta da linha oficial';
  }

  /** While the question is open: nothing that gives away the proposer or the result. */
  questionItems(v: Vote): ReceiptItem[] {
    const verifyUrl = v.links.official;
    return [
      { label: 'Título oficial', value: v.title.value, src: v.title.src, verifyUrl },
      ...(v.description ? [{ label: 'Descrição oficial da votação', value: v.description.value, src: v.description.src, verifyUrl }] : []),
      { label: 'Tema', value: v.theme.name ?? NO_THEME_LABEL, src: v.theme.src, verifyUrl },
      { label: 'Votação na generalidade', value: ptDate(v.dates.generalidade), src: v.dates.src, verifyUrl }
    ];
  }

  /** The calculation behind one party's percentage, plus where each part comes from. */
  scoreItems(s: PartyScore): ReceiptItem[] {
    const f = this.file()!;
    const src = { source: sourceKey(f.sources, 'ar-iniciativas'), field: 'IniEventos[].Votacao[].detalhe', rule: SCORE_RULE };
    const calc = s.max
      ? `2 × ${s.same} iguais + 1 × ${s.half} com abstenção de um lado + 0 × ${s.opposite} opostas = ${s.points} de ${s.max} pontos = ${s.percentage}%`
      : 'Nenhuma pergunta conta para este partido.';
    return [
      { label: `Concordância com ${s.party}`, value: calc, src },
      {
        label: 'Perguntas',
        value: `${this.result().answered} ${this.result().answered === 1 ? 'respondida' : 'respondidas'}, ` +
          `${this.result().skipped} ${this.result().skipped === 1 ? 'saltada' : 'saltadas'}; ` +
          `${s.max / 2} ${s.max / 2 === 1 ? 'conta' : 'contam'} para ${s.party}, ${s.notCounted} não (sem posição única do partido na linha oficial)`,
        src
      },
      { label: 'Partidos comparados', value: f.parties.join(', '), src: f.partiesSrc }
    ];
  }

  slugOf(code: string): string | null {
    return this.partiesFile()?.parties.find(p => p.code === code)?.slug ?? null;
  }

  monthLabel(month: string | undefined): string {
    if (!month) return '—';
    const [y, m] = month.split('-');
    return `${m}-${y}`;
  }

  monthStart(month: string): string {
    return `${month}-01`;
  }
}
