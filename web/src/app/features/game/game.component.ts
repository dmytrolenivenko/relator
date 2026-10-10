import { DatePipe } from '@angular/common';
import { Component, ElementRef, HostListener, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { take } from 'rxjs';
import { TermComponent } from '../../core/glossary/term.component';
import { Position, Vote, VotesFile } from '../../core/models/vote.models';
import { PartiesService } from '../../core/parties.service';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ANSWER_LABEL, Answer, PartyScore, Played, SCORE_RULE, points, score } from '../../core/scoring';
import { VotesService } from '../../core/votes.service';
import { VoteColumnsComponent } from '../votes/vote-columns.component';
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

/**
 * Share link: the setup and the answers, nothing else. The questions follow from the setup (no draw),
 * so the same link gives the same result. v = fingerprint of the questions: if the data changed, the link is refused.
 *   ?res=1&t=8447,none&de=2025-01&ate=2025-12&n=10&r=FACS…&v=…
 */
const ANSWER_CODE: Record<Answer, string> = { F: 'F', A: 'A', C: 'C', skip: 'S' };
const CODE_ANSWER: Record<string, Answer> = { F: 'F', A: 'A', C: 'C', S: 'skip' };
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const SIZE_PARAM: Record<string, '10' | '20' | 'all'> = { '10': '10', '20': '20', todas: 'all' };

/** Short fingerprint (FNV-1a, base 36) of the question ids, in order. */
function fingerprint(votes: Vote[]): string {
  let h = 0x811c9dc5;
  for (const ch of votes.map(v => v.id).join(',')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** "Vota tu": answer real first-reading votes, see which groups voted like you. */
@Component({
  selector: 'vp-game',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, SourceChipComponent, TermComponent, CheckedTagComponent, VoteColumnsComponent],
  templateUrl: './game.component.html',
  styleUrl: './game.component.css'
})
export class GameComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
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
  /** "Personalizar" open: closed by default, the quick start covers most visits. */
  readonly customOpen = signal(false);

  // Play
  readonly questions = signal<Vote[]>([]);
  readonly index = signal(0);
  readonly answers = signal<Answer[]>([]);

  // Results: parties whose question-by-question list is open
  readonly openParties = signal<Set<string>>(new Set());

  // Share
  readonly badLink = signal(false);
  readonly copyState = signal<'idle' | 'ok' | 'manual'>('idle');
  readonly canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  private copyTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly injector = inject(Injector);
  private readonly card = viewChild<ElementRef<HTMLElement>>('card');
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');
  private readonly nextBtn = viewChild<ElementRef<HTMLElement>>('nextBtn');

  constructor() {
    // A shared link opens straight on its result, once the votes file is in; ?comecar=1 (home page) starts with the defaults.
    inject(VotesService).file$.pipe(take(1), takeUntilDestroyed()).subscribe(f => {
      const q = this.route.snapshot.queryParams;
      if (q['r'] !== undefined) this.restore(f, q);
      else if (q['comecar'] === '1') this.quickStart();
    });
  }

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
  private readonly base = computed(() => this.eligible(this.withRecommendations()));

  /** Questions "Começar já" gives: the default choices (laws only, every theme, the whole term, 10). */
  readonly defaultCount = computed(() => Math.min(10, this.eligible(false).length));

  private eligible(withRecommendations: boolean): Vote[] {
    return (this.file()?.votes ?? []).filter(v =>
      !v.unanimous && !v.duplicateOf && !!v.vote.positions && !!v.dates.generalidade &&
      (v.kind === 'lei' || withRecommendations));
  }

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

  /** Per played vote: the points text after each party, built once so the breakdown's inputs stay stable. */
  readonly pointNotes = computed(() => new Map(this.played().map(p => [
    p.vote.id,
    p.answer === 'skip' ? undefined : (party: string) => `(${this.pointsFor(p.vote, p.answer, party)})`
  ])));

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

  /** "Começar já": back to the default choices, then start. */
  quickStart(): void {
    this.withRecommendations.set(false);
    this.themes.set(new Set());
    this.from.set('');
    this.to.set('');
    this.size.set('10');
    this.start();
  }

  start(): void {
    this.clearLink();
    this.badLink.set(false);
    this.questions.set(spread(this.pool(), this.count()));
    this.answers.set([]);
    this.openParties.set(new Set());
    this.index.set(0);
    this.step.set('play');
    scrollTo({ top: 0 });
    this.afterRender(() => this.heading()?.nativeElement.focus({ preventScroll: true }));
  }

  answer(a: Answer): void {
    if (this.currentAnswer()) return; // revealed already
    this.answers.update(list => [...list, a]);
    // The answer buttons are gone: focus moves to "Seguinte", so Enter goes on.
    this.afterRender(() => this.nextBtn()?.nativeElement.focus({ preventScroll: true }));
  }

  next(): void {
    if (this.index() + 1 < this.questions().length) {
      this.index.update(i => i + 1);
      // The progress bar and card at the top, just under the sticky header (scroll-padding-top).
      this.afterRender(() => {
        this.card()?.nativeElement.scrollIntoView({ block: 'start' });
        this.heading()?.nativeElement.focus({ preventScroll: true });
      });
    } else {
      this.finish();
    }
  }

  private afterRender(fn: () => void): void {
    afterNextRender(fn, { injector: this.injector });
  }

  /** Keys while playing: 1 / 2 / 3 / S answer; Enter or → goes on (Enter on a focused button or link does its own thing). */
  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (this.step() !== 'play' || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, select, textarea, [contenteditable], [role="dialog"]') || document.querySelector('[aria-modal="true"]')) return;
    if (!this.currentAnswer()) {
      const a = ({ '1': 'F', '2': 'A', '3': 'C', s: 'skip', S: 'skip' } as Record<string, Answer>)[e.key];
      if (a) { e.preventDefault(); this.answer(a); }
    } else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !t?.closest('button, a, summary'))) {
      e.preventDefault();
      this.next();
    }
  }

  finish(): void {
    this.step.set('results');
    this.copyState.set('idle');
    // The address bar holds the share link: reload or copy it and the same result comes back.
    this.router.navigate([], { relativeTo: this.route, queryParams: { ...this.shareParams(), voltar: this.voltar() }, replaceUrl: true });
    scrollTo({ top: 0 });
  }

  again(): void {
    this.clearLink();
    this.step.set('setup');
    scrollTo({ top: 0 });
  }

  toggleParty(party: string): void {
    const next = new Set(this.openParties());
    if (next.has(party)) next.delete(party); else next.add(party);
    this.openParties.set(next);
  }

  /** Setup + answers, as short query params; no personal data. */
  private shareParams(): Params {
    const { from, to } = this.period();
    const themes = [...this.themes()].sort();
    return {
      ...(this.withRecommendations() ? { res: '1' } : {}),
      ...(themes.length ? { t: themes.join(',') } : {}),
      de: from, ate: to,
      n: this.size() === 'all' ? 'todas' : this.size(),
      r: this.answers().map(a => ANSWER_CODE[a]).join(''),
      v: fingerprint(this.questions())
    };
  }

  readonly shareUrl = computed(() => {
    if (this.step() !== 'results') return '';
    const tree = this.router.createUrlTree(['/vota-tu'], { queryParams: this.shareParams() });
    return location.origin + this.router.serializeUrl(tree);
  });

  /** Rebuilds a shared game. Anything off (unknown theme, month, size, answer, or questions changed) → normal start screen. */
  private restore(f: VotesFile, q: Params): void {
    if (q['r'] === undefined) return;
    if (this.tryRestore(f, q)) return;
    this.withRecommendations.set(false);
    this.themes.set(new Set());
    this.from.set('');
    this.to.set('');
    this.size.set('10');
    this.questions.set([]);
    this.answers.set([]);
    this.badLink.set(true);
    this.clearLink();
  }

  private tryRestore(f: VotesFile, q: Params): boolean {
    const str = (k: string): string | null => (typeof q[k] === 'string' ? q[k] : null);
    const res = str('res'), t = str('t'), de = str('de'), ate = str('ate'), n = str('n'), r = str('r'), v = str('v');
    if (res !== null && res !== '1') return false;
    if (!de || !ate || !MONTH.test(de) || !MONTH.test(ate) || de > ate) return false;
    if (!n || !SIZE_PARAM[n] || !r || !v || !/^[FACS]{1,2000}$/.test(r)) return false;

    const known = new Set([...f.themes.map(x => x.id), NO_THEME]);
    const themes = t === null ? [] : t.split(',');
    if (themes.some(id => !known.has(id)) || new Set(themes).size !== themes.length) return false;

    this.withRecommendations.set(res === '1');
    if (!this.months().includes(de) || !this.months().includes(ate)) return false;
    this.from.set(de);
    this.to.set(ate);
    this.themes.set(new Set(themes));
    this.size.set(SIZE_PARAM[n]);

    const questions = spread(this.pool(), this.count());
    if (r.length > questions.length || fingerprint(questions) !== v) return false;

    this.questions.set(questions);
    this.answers.set([...r].map(c => CODE_ANSWER[c]));
    this.index.set(r.length - 1);
    this.openParties.set(new Set());
    this.step.set('results');
    return true;
  }

  /** Back to a plain /vota-tu address (new game, or a link that did not work); the back link's ?voltar stays. */
  private clearLink(): void {
    if (Object.keys(this.route.snapshot.queryParams).some(k => k !== 'voltar')) {
      this.router.navigate([], { relativeTo: this.route, queryParams: { voltar: this.voltar() }, replaceUrl: true });
    }
  }

  /** Where the page's back link goes (core/back.service.ts); kept when the game rewrites the address. */
  private voltar(): string | null {
    const v = this.route.snapshot.queryParams['voltar'];
    return typeof v === 'string' ? v : null;
  }

  async copyLink(): Promise<void> {
    const url = this.shareUrl();
    let ok: boolean;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      ok = this.legacyCopy(url);
    }
    this.copyState.set(ok ? 'ok' : 'manual');
    clearTimeout(this.copyTimer);
    if (ok) this.copyTimer = setTimeout(() => this.copyState.set('idle'), 4000);
  }

  /** No clipboard API or permission: the old copy command; false → the link is shown to copy by hand. */
  private legacyCopy(text: string): boolean {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }

  share(): void {
    navigator.share({ title: 'Vota tu · Relator.pt', url: this.shareUrl() }).catch(() => undefined);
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
