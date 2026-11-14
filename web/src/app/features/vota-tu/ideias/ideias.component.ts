import { HttpClient } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { partyColor } from '../../../core/party-colors';
import { noIndex, pageTitle } from '../../../core/page-title';
import { THEME_SUBS, committeeCode } from '../../../core/themes';
import { namesAuthorIn } from '../plain-title';
import { pontos } from '../pontos';
import {
  ACTS_PER_PARTY, Act, Answer, Duel, FINALISTS, MAX_IMPORTANT, PHRASES_PER_PARTY, Pledge, RULE_ATOS, RULE_PALAVRAS, RawAct,
  buildActs, duelAnswers, gapLabel, guessHit, keepTop, leaders, pickActsFor, pickDuels, revealOrder, rng, shareText, shuffled, tally, verdict, wordsAndActs
} from './ideias-scoring';

/** `programas/ideias-frases.json`: the quote cards, made once from the frozen programmes (tools/programas/game-cards.mjs). */
interface Cards {
  parties: { code: string; name: string; pages: number; url: string; title: string }[];
  themes: { key: string; label: string }[];
  pledges: Pledge[];
}
interface Game { parties: (Cards['parties'][number] & { color: string })[]; themes: Cards['themes']; pledges: Pledge[]; acts: Act[] }
type Step = 'intro' | 'themes' | 'words' | 'acts' | 'guess' | 'reveal';
interface PAnswer extends Answer { id: string }
interface Saved { v: 3; step: Step; picked: string[]; seed: number; w: PAnswer[]; a: PAnswer[]; guess: string | null }

const OUTCOME: Record<Act['outcome'], string> = { lei: 'Virou lei', rejeitada: 'Rejeitada', curso: 'Em curso' };
const FEW_ACTS = 12;
/** «3 de 4»: the points behind a percentage, so a 100% is seen to be one answer or four. */
const outOf = (sc: { s: number; m: number } | undefined): string => (sc && sc.m ? `${sc.s} de ${sc.m}` : '');
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const KEY = 'relator.votaTu.ideias';
const GREY = '#8B958E';
const URL_GAME = 'https://relator.pt/vota-tu/ideias';
/** Authors that are not in the game as parties, but whose names would still give an act away. */
const OTHER_NAMES = [{ code: 'PSD', name: '' }, { code: 'CDS-PP', name: '' }, { code: 'JPP', name: '' }];
/** The app's own committee → sub-theme rule (core/themes.ts); null for a committee with no sub-theme. */
const subOfCommittee = (name: string | null): string | null => THEME_SUBS.find(s => s.committees.includes(committeeCode(name) ?? ''))?.key ?? null;

/**
 * «Diz e faz»: anonymous sentences from the parties' 2025 programmes, then anonymous law proposals of the parties that stayed, a guess,
 * and only then the names, one mask at a time, furthest first. The sentences are the frozen programmes (programas/ideias-frases.json),
 * the proposals are Parliament's own (data/ideias-atos.json, rebuilt every day). Progress is kept in this tab only (sessionStorage), never sent.
 */
@Component({
  selector: 'vp-ideias',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './ideias.component.html',
  styleUrl: './ideias.component.css'
})
export class IdeiasComponent {
  private readonly robots = noIndex();
  private readonly title = pageTitle(() => 'Diz e faz');
  private readonly san = inject(DomSanitizer);
  private readonly http = inject(HttpClient);
  /** The sentences are needed to play; the proposals are not: without them the game still runs on the sentences alone. */
  readonly data = toSignal(forkJoin({
    cards: this.http.get<Cards>('programas/ideias-frases.json'),
    atos: this.http.get<{ acts: RawAct[] }>('data/ideias-atos.json').pipe(catchError(() => of({ acts: [] as RawAct[] })))
  }).pipe(map(({ cards, atos }): Game => {
    const codes = cards.parties.map(p => p.code), named = [...cards.parties, ...OTHER_NAMES];
    return {
      parties: cards.parties.map(p => ({ ...p, color: partyColor(p.code) })), themes: cards.themes, pledges: cards.pledges,
      acts: buildActs(atos.acts, codes, subOfCommittee, (title, authors) => namesAuthorIn(title, named, authors))
    };
  })));

  readonly ruleWords = RULE_PALAVRAS;
  readonly ruleActs = RULE_ATOS;
  readonly maxImportant = MAX_IMPORTANT;
  readonly perParty = PHRASES_PER_PARTY;
  readonly outcome = OUTCOME;

  readonly step = signal<Step>('intro');
  readonly picked = signal<string[]>([]);
  private readonly seed = signal(1);
  readonly wAns = signal<PAnswer[]>([]);
  readonly aAns = signal<PAnswer[]>([]);
  readonly guess = signal<string | null>(null);
  readonly doubleNow = signal(false);
  readonly seen = signal(false);
  readonly last = signal<{ party: string; yes: boolean | null } | null>(null);
  readonly shared = signal('');

  readonly codes = computed(() => (this.data()?.parties ?? []).map(p => p.code));
  readonly order = computed(() => shuffled(this.codes(), rng(this.seed() + 1)));
  private readonly built = computed(() => {
    const d = this.data(); if (!d || !this.picked().length) return { duels: [] as Duel[], missing: [] as { party: string; theme: string }[] };
    return pickDuels(d.pledges, this.codes(), this.picked(), this.seed());
  });
  readonly duels = computed(() => this.built().duels);
  readonly missing = computed(() => this.built().missing);
  /** Every phrase of the game, for the list of those chosen at the end. */
  private readonly cards = computed(() => this.duels().flatMap(u => [u.a, u.b]));
  /** A duel gives two answers, one per party, so the duel the reader is on is half the answers given. */
  readonly di = computed(() => this.wAns().length / 2);
  readonly duel = computed(() => this.duels()[this.di()] ?? null);
  readonly usedImportant = computed(() => this.wAns().filter(a => a.double).length / 2);

  readonly wScore = computed(() => tally(this.codes(), this.wAns()));
  readonly finalists = computed(() => keepTop(this.codes(), this.wScore(), FINALISTS));
  readonly actDeck = computed(() => {
    const d = this.data(); if (!d || this.di() < this.duels().length || !this.duels().length) return [] as Act[];
    const fin = this.finalists(), n = fin.length > 6 ? 1 : ACTS_PER_PARTY;
    return shuffled(fin.flatMap(p => pickActsFor(d.acts, p, this.picked(), n)), rng(this.seed() + 2));
  });
  readonly ai = computed(() => this.aAns().length);
  readonly act = computed(() => this.actDeck()[this.ai()] ?? null);
  readonly aScore = computed(() => tally(this.finalists(), this.aAns()));
  readonly wLead = computed(() => leaders(this.codes(), this.wScore()));
  readonly aLead = computed(() => leaders(this.finalists(), this.aScore()));
  readonly sentence = computed(() => verdict(this.wLead(), this.aLead(), c => this.name(c)));
  readonly hit = computed(() => guessHit(this.guess(), this.wLead()));

  /** The live crowd: one anonymous face per party in mask order, its size and mood from the reader's own agreement so far. */
  readonly crowd = computed(() => {
    const sc = this.wScore(), last = this.last();
    return this.order().map((c, i) => {
      const pct = sc[c].pct, r = 10 + (pct ?? 40) / 100 * 9, cheer = last?.party === c && last.yes === true, sad = last?.party === c && last.yes === false;
      return { n: i + 1, pct, svg: this.face(GREY, r, pct === null ? 'smile' : cheer ? 'grin' : sad || pct < 34 ? 'frown' : pct >= 67 ? 'grin' : 'smile', cheer ? 'up' : sad ? 'low' : undefined, i) };
    });
  });
  /** The reveal: furthest first, so the closest party is the last mask to come off. */
  readonly rows = computed(() => {
    const w = this.wScore(), a = this.aScore(), fin = this.finalists();
    return revealOrder(this.codes(), w).map((c, i) => {
      const wa = wordsAndActs(c, w, a), win = this.wLead().includes(c);
      return { code: c, i, left: !fin.includes(c), win, guessed: this.guess() === c, label: fin.includes(c) && wa.acts === null ? 'Sem propostas respondidas nos teus temas: só contam as frases' : gapLabel(fin.includes(c) ? wa.gap : null), ...wa, wn: outOf(w[c]), an: outOf(a[c]), wm: w[c]?.m ?? 0, am: a[c]?.m ?? 0,
        svg: this.face(this.party(c)?.color ?? GREY, 20, win ? 'grin' : (wa.words ?? 0) >= 50 ? 'smile' : 'frown', win ? 'up' : undefined, i) };
    });
  });
  readonly agreed = computed(() => [...this.rows()].reverse().map(r => ({ code: r.code, items: this.wAns().filter(x => x.party === r.code && x.yes).map(x => this.cards().find(d => d.id === x.id)!).filter(Boolean) })).filter(r => r.items.length));

  constructor() {
    try {
      const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved | null;
      if (s?.v === 3 && s.step !== 'intro') { this.picked.set(s.picked); this.seed.set(s.seed); this.wAns.set(s.w); this.aAns.set(s.a); this.guess.set(s.guess); this.step.set(s.step); }
    } catch { /* no storage: start fresh */ }
    effect(() => {
      const s: Saved = { v: 3, step: this.step(), picked: this.picked(), seed: this.seed(), w: this.wAns(), a: this.aAns(), guess: this.guess() };
      try { if (s.step === 'intro') sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
    });
  }

  private face(fill: string, r: number, mouth: 'smile' | 'grin' | 'frown', hands: 'up' | 'low' | undefined, i: number): SafeHtml {
    const w = Math.ceil(r * 2.6), h = Math.ceil(r * 2.3), cx = w / 2, cy = r * 1.15;
    const svg = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${pontos({ cx, cy, r, fill, mouth, hands, blink: 3.6 + (i % 4) * .7, delay: (i * .37) % 2 })}</svg>`;
    return this.san.bypassSecurityTrustHtml(svg);   // our own SVG string, built from numbers and fixed colours
  }

  party = (c: string) => this.data()?.parties.find(p => p.code === c);
  name = (c: string): string => this.party(c)?.name ?? c;
  themeLabel = (k: string): string => this.data()?.themes.find(t => t.key === k)?.label ?? k;
  mask = (c: string): string => `Ponto ${this.order().indexOf(c) + 1}`;
  pct = (x: number | null): string => (x === null ? '—' : `${x}%`);
  /** Every party is in PHRASES_PER_PARTY duels and a duel has two parties. */
  duelCount = (parties: number): number => (parties * PHRASES_PER_PARTY) / 2;
  /** A theme with fewer bills than this, across all parties, gets a note on its tile: the Parliament round will be short or skipped. */
  private readonly actsByTheme = computed(() => { const m = new Map<string, number>(); for (const a of this.data()?.acts ?? []) m.set(a.theme, (m.get(a.theme) ?? 0) + 1); return m; });
  few = (key: string): boolean => (this.actsByTheme().get(key) ?? 0) < FEW_ACTS;
  /** «2026-05-22» as «22 de maio de 2026». */
  ptDate = (iso: string): string => {
    const [y, m, d] = iso.split('-').map(Number);
    return y && m && d ? `${d} de ${MONTHS[m - 1]} de ${y}` : iso;
  };
  /** The finalists with no bill in the chosen themes, as the masks they still wear: their names stay hidden until the reveal. */
  readonly withoutActs = computed(() => this.finalists().filter(p => !this.actDeck().some(a => a.party === p)).map(p => this.mask(p)).sort());
  /** How bills fare in this Parliament, for the first bill card: most opposition bills are rejected whoever writes them, and that is not a verdict. */
  readonly fate = computed(() => {
    const acts = this.data()?.acts ?? [], n = acts.length || 1, share = (o: Act['outcome']) => Math.round((100 * acts.filter(a => a.outcome === o).length) / n);
    return { rejeitada: share('rejeitada'), lei: share('lei') };
  });
  /** The text of a card: «…» first when the sentence starts in the middle of a list (the programme's words are never changed). */
  cardText = (c: Pledge): string => (c.cont ? '…' : '') + c.text;
  /** The party's own programme at that page; only linked once the party's name is out. */
  pdf = (code: string, page: number): string => `${this.party(code)?.url ?? ''}#page=${page}`;
  /** The proposals the reader answered, with their party now known, the closest party first. */
  readonly actsNamed = computed(() => [...this.rows()].reverse().map(r => ({ code: r.code, items: this.aAns().filter(x => x.party === r.code).map(x => this.actDeck().find(d => d.id === x.id)!).filter(Boolean) })).filter(r => r.items.length));

  begin(): void { this.step.set('themes'); }
  toggleTheme(k: string): void { this.picked.update(p => (p.includes(k) ? p.filter(x => x !== k) : p.length < 3 ? [...p, k] : p)); }
  start(): void {
    if (!this.data() || !this.picked().length) return;
    this.seed.set(Math.floor(Math.random() * 1e9));
    this.wAns.set([]); this.aAns.set([]); this.guess.set(null); this.last.set(null); this.doubleNow.set(false); this.seen.set(false); this.shared.set('');
    this.step.set('words');
  }
  toggleDouble(): void { if (this.doubleNow() || this.usedImportant() < MAX_IMPORTANT) this.doubleNow.update(v => !v); }
  /** The reader picks the left phrase, the right one, or none: the picked phrase's party cheers in the crowd. */
  answerDuel(choice: 'a' | 'b' | null): void {
    const u = this.duel(); if (!u) return;
    this.wAns.update(a => [...a, ...duelAnswers(u, choice, this.doubleNow())]);
    const won = choice === null ? null : choice === 'a' ? u.a.party : u.b.party;
    this.last.set(won ? { party: won, yes: true } : null); this.doubleNow.set(false);
    if (!this.duel()) { this.last.set(null); this.step.set(this.actDeck().length ? 'acts' : 'guess'); }
  }
  undo(): void { if (this.wAns().length) { this.wAns.update(a => a.slice(0, -2)); this.last.set(null); this.doubleNow.set(false); } }
  answerAct(yes: boolean | null): void { const a = this.act(); if (!a) return; this.aAns.update(x => [...x, { id: a.id, party: a.party, yes }]); this.seen.set(true); }
  nextAct(): void { this.seen.set(false); if (!this.act()) this.step.set('guess'); }
  pickGuess(c: string | null): void { this.guess.set(c); this.step.set('reveal'); }

  async share(): Promise<void> {
    const text = shareText(this.sentence(), this.hit(), URL_GAME);
    try {
      if (navigator.share) { await navigator.share({ text }); this.shared.set('Partilhado.'); return; }
      await navigator.clipboard.writeText(text); this.shared.set('Copiado. Cola onde quiseres.');
    } catch { this.shared.set(''); }
  }
  restart(): void { this.step.set('intro'); this.picked.set([]); this.wAns.set([]); this.aAns.set([]); this.guess.set(null); this.shared.set(''); }
}
