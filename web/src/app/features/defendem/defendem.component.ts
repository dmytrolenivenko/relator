import { HttpClient } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { VotesService } from '../../core/data/votes.service';
import { VotesFile } from '../../core/models/vote.models';
import { PARTY_COLOR_FALLBACK, partyColor } from '../../core/site/party-colors';
import { pageTitle } from '../../core/site/page-title';
import { THEME_SUBS, committeeCode, subColor } from '../../core/site/themes';
import { Candidatura, candOfAuthors } from '../vota-tu/candidaturas';
import { RawAct, isBudget } from '../vota-tu/ideias/ideias-scoring';
import { pontos } from '../vota-tu/pontos';
import {
  ActCount, BillLite, Entry, HEAT_DAYS, VOTE_LABEL, billsByTopic, euActs, subjectBills, voteGroups, HotRow, MAX_GAME_TOPICS, MIN_GAME_PARTIES, RULE_CALOR, TOP_SUBJECTS, actTest, heatBoard, mergeHot, OTHER, Proposal, RULE_ASSUNTOS, RULE_COMPARAR, RULE_DEFENDEM, RULE_IGUAL, RULE_INTERESSE, RULE_JOGO, RULE_MANTEM,
  RULE_PESO, SHOWN, Topic, actsLine, actsOf, blindHolders, compareAfter, dealRounds, drawOrder, groupRows, interestOverlap, measuresOf, parseChosen, search,
  leadOf, sharedTopics, sortDebate, stanceOf, tallyAgree, toggleChosen, topicRows, waffle, weightsOf
} from './defendem';

/** A law as the page shows it: its number and title, who filed it, the result, the EU acts it names, and how the parties voted. */
interface BillView { id: string; number: string; title: string; authors: string; date: string; result: string; ok: boolean; eu: ReturnType<typeof euActs>; groups: { k: 'F' | 'A' | 'C'; label: string; parties: string[] }[] }
interface PartyRow { code: string; name: string; short: string; title: string; url: string; pages: number; n: number }
interface ThemeRow { key: string; label: string; topics: Topic[] }
interface Dataset { parties: PartyRow[]; themes: ThemeRow[]; hot?: HotRow[]; entries: Entry[] }
/** The hot subjects have no budget area or committee, so no theme colour: calm, distinct, never a party colour (docs/design.md §4.5 owns the palette). */
const HOT_COLORS: Readonly<Record<string, string>> = { imigracao: '#8A5A3C', seguranca: '#4C5E6E', corrupcao: '#7A6B2E', guerra: '#5E4B6E', costumes: '#2E6B66' };
type View = 'debate' | 'comparar' | 'partido' | 'jogo';
/** «Às cegas»: what is kept in this tab (the deck is dealt again from the seed, so only the choices are stored). */
interface GameState { v: 1; seed: number; topics: string[]; step: 'temas' | 'ronda' | 'fim'; i: number; picked: string[] }
const GAME_KEY = 'relator.defendem.jogo';
const newGame = (): GameState => ({ v: 1, seed: Math.floor(Math.random() * 1e9), topics: [], step: 'temas', i: 0, picked: [] });

/** How many quotes a search shows before «ver mais». */
const SEARCH_SHOWN = 40;
/** The topics a reader marked, kept in this tab only. */
const MARKS_KEY = 'relator.defendem.marcas';

/**
 * «O que defendem os partidos»: what each of the nine 2025 programmes proposes, word for word with the page (tools/programas/defendem-data.mjs).
 * «Comparar»: two or more parties, one theme at a time, as topics × parties with the number of proposals, split into «em todos», «só em
 * alguns» and «só num»; a topic opens on the quotes. «Por partido»: one programme on its own. The reader can mark the topics that matter
 * to them and see which programmes write about them. «Às cegas» (?vista=jogo): pick topics, tick the anonymous quotes you agree with, then see
 * whose they were and open «Comparar» on those parties. The view lives in the address (?vista, ?tema, ?p, ?partido, ?q).
 */
@Component({
  selector: 'vp-defendem',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './defendem.component.html',
  styleUrl: './defendem.component.css'
})
export class DefendemComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly san = inject(DomSanitizer);
  private readonly title = pageTitle(() => 'O que defendem os partidos');
  private readonly qp = toSignal(this.route.queryParamMap);
  private readonly http = inject(HttpClient);
  private readonly votesSvc = inject(VotesService);
  readonly data = toSignal(this.http.get<Dataset>('programas/defendem.json').pipe(catchError(() => of(null))), { initialValue: undefined });
  private readonly atos = toSignal(this.http.get<{ acts: RawAct[] }>('data/ideias-atos.json').pipe(catchError(() => of(null))), { initialValue: undefined });
  private readonly cands = toSignal(this.http.get<{ candidaturas: Candidatura[] }>('data/candidaturas.json').pipe(catchError(() => of(null))), { initialValue: undefined });

  readonly ruleDefendem = RULE_DEFENDEM;
  readonly ruleAssuntos = RULE_ASSUNTOS;
  readonly ruleComparar = RULE_COMPARAR;
  readonly ruleMantem = RULE_MANTEM;
  readonly rulePeso = RULE_PESO;
  readonly ruleIgual = RULE_IGUAL;
  readonly ruleInteresse = RULE_INTERESSE;
  readonly ruleJogo = RULE_JOGO;
  readonly ruleCalor = RULE_CALOR;
  readonly topSubjects = TOP_SUBJECTS;
  readonly heatDays = HEAT_DAYS;
  readonly maxTopics = MAX_GAME_TOPICS;
  readonly letters = ['A', 'B', 'C', 'D', 'E'];
  readonly shown = SHOWN;
  readonly lead = leadOf;
  /** On a party's page, each theme opens on one proposal; «+N» shows the rest. */
  readonly partyShown = 1;
  readonly searchShown = SEARCH_SHOWN;
  private readonly seed = Math.floor(Math.random() * 1e9);
  readonly open = signal<ReadonlySet<string>>(new Set());
  readonly row = signal<string | null>(null);
  readonly marks = signal<ReadonlySet<string>>(this.loadMarks());
  readonly moreResults = signal(false);
  readonly game = signal<GameState>(this.loadGame());
  /** The theme whose topics the game's first screen shows. */
  readonly gameTheme = signal('imigracao');
  private readonly faces = new Map<string, SafeHtml>();

  /** The order of the parties, drawn once per visit. */
  readonly order = computed(() => drawOrder(this.data()?.parties ?? [], this.seed));
  readonly codes = computed(() => this.order().map(p => p.code));
  readonly view = computed<View>(() => { const v = this.qp()?.get('vista'); return v === 'comparar' || v === 'partido' || v === 'jogo' ? v : 'debate'; });
  private readonly themeOfCommittee = (c: string | null): string | null => THEME_SUBS.find(s => s.committees.includes(committeeCode(c) ?? ''))?.key ?? null;
  /** The 13 themes and the hot subjects, the hot quotes folded in (mergeHot): the compare view, the stances and the game read these. */
  private readonly hotRows = computed(() => this.data()?.hot ?? []);
  readonly entriesAll = computed(() => { const d = this.data(); return d ? mergeHot(d.entries, this.hotRows()) : []; });
  readonly allThemes = computed<ThemeRow[]>(() => { const d = this.data(); return d ? [...d.themes, ...this.hotRows().map(h => ({ key: h.key, label: h.label, topics: h.topics }))] : []; });
  /** The open subject: the one in the address, else the hottest. */
  readonly theme = computed<ThemeRow | undefined>(() => { const all = this.allThemes(), k = this.qp()?.get('tema'); return all.find(t => t.key === k) ?? all.find(t => t.key === this.board()[0]?.key) ?? all[0]; });
  readonly party = computed(() => { const k = this.qp()?.get('partido'); return this.order().find(p => p.code === k) ?? this.order()[0]; });
  /** The parties being compared: `?p=PS,AD`, or the old `?a=&b=`, or all of them. */
  readonly chosen = computed(() => {
    const q = this.qp(), all = this.codes();
    const old = [q?.get('a'), q?.get('b')].filter((x): x is string => !!x).join(',');
    return parseChosen(q?.get('p') ?? old, all, all).sort((a, b) => all.indexOf(a) - all.indexOf(b));
  });
  readonly q = computed(() => this.qp()?.get('q') ?? '');
  readonly allChosen = computed(() => this.chosen().length === this.codes().length);

  /** The board: every subject sized by heat (bills that came into Parliament in the last HEAT_DAYS days); unknown until the bills load, never invented. */
  readonly board = computed(() => {
    const d = this.data(); if (!d) return [];
    const acts = this.atos()?.acts.filter(a => !isBudget(a.title)).map(a => ({ title: a.title, date: a.date, committee: a.committee })) ?? null;
    return heatBoard(d.themes, this.hotRows(), this.entriesAll(), acts, this.themeOfCommittee, new Date());
  });
  readonly heatKnown = computed(() => this.board().some(s => s.recent !== null));
  readonly boardOpen = signal(false);
  /** The squares on show: the hottest few, or all; the open subject is always there so the reader never loses it. */
  readonly boardView = computed(() => {
    const open = this.boardOpen(), cur = this.theme()?.key;
    return this.board().filter((s, i) => open || i < TOP_SUBJECTS || s.key === cur).map(s => ({ s }));
  });
  /** The date the heat counts from, as the page prints it. */
  readonly heatSince = new Date(Date.now() - HEAT_DAYS * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
  toggleBoard(): void { this.boardOpen.update(v => !v); }
  readonly rows = computed(() => { const d = this.data(), t = this.theme(); return d && t ? topicRows(this.entriesAll(), t.key, t.topics, this.chosen()) : []; });
  readonly groups = computed(() => groupRows(this.rows(), this.chosen()));
  readonly otherRow = computed(() => this.rows().find(r => r.id.endsWith('.' + OTHER)));
  /** The groups as the page shows them: «em todos», «só em alguns», then one «só num» per party that has any. */
  readonly sections = computed(() => {
    const g = this.groups(), n = this.chosen().length, out: { k: string; title: string; hint: string; party: string | null; rows: typeof g.all }[] = [];
    if (g.all.length) out.push({ k: 'all', title: n === 2 ? 'Nos dois' : 'Em todos os ' + n, hint: 'Todos os escolhidos têm propostas nestes assuntos.', party: null, rows: g.all });
    if (g.some.length) out.push({ k: 'some', title: 'Só em alguns', hint: 'Uns têm propostas nestes assuntos, outros não.', party: null, rows: g.some });
    for (const o of g.only) if (o.rows.length) out.push({ k: 'only:' + o.party, title: 'Só ' + this.shortOf(o.party), hint: 'Só este programa tem propostas nestes assuntos, entre os escolhidos.', party: o.party, rows: o.rows });
    return out;
  });
  /* «Escreveu / Votou»: the votes file is big (shared with the rest of the site), so it is fetched only when the reader asks for it. */
  readonly votesOn = signal(false);
  readonly votesFile = signal<VotesFile | null>(null);
  showVotes(): void {
    if (this.votesOn()) return;
    this.votesOn.set(true);
    this.votesSvc.file$.subscribe({ next: f => this.votesFile.set(f), error: () => this.votesOn.set(false) });
  }
  private billView(b: BillLite): BillView {
    const r = b.result ?? '', d = b.date ? b.date.split('-').reverse().join('-') : '';
    return {
      id: b.id, number: b.number, title: b.title, authors: b.authors.join(', '), date: d, result: r, ok: /^Aprov/.test(r), eu: euActs(b.title),
      groups: voteGroups(b.positions, this.codes()).map(g => ({ k: g.k, label: VOTE_LABEL[g.k], parties: g.parties }))
    };
  }
  /** The laws of the open subject with a recorded vote (laws that carry EU rules are shown apart, on top). */
  private readonly subjectLaws = computed<BillLite[]>(() => {
    const f = this.votesFile(), t = this.theme(); if (!f || !t) return [];
    const hot = this.hotRows().find(h => h.key === t.key);
    const lite: BillLite[] = f.votes.filter(v => v.kind === 'lei').map(v => ({
      id: v.id, number: v.number, title: v.title.value, authors: v.authors.names, result: (v.finalResult ?? v.result)?.value ?? null,
      date: v.dates.finalGlobal ?? v.dates.generalidade ?? v.dates.entrada, committee: v.theme?.name ?? null, positions: v.vote.positions
    }));
    return subjectBills(lite, { key: t.key, hot: !!hot, acts: hot?.acts, actsNot: hot?.actsNot }, this.themeOfCommittee);
  });
  /** «A lei europeia»: the laws whose title names EU regulations or directives, each linked to its text. */
  readonly euLaws = computed(() => this.subjectLaws().filter(b => euActs(b.title).length).map(b => this.billView(b)));
  private readonly lawsByTopic = computed(() => { const t = this.theme(); return t ? billsByTopic(this.subjectLaws().filter(b => !euActs(b.title).length), t.topics, t.key) : {}; });
  readonly lawCount = computed(() => this.subjectLaws().length);
  /** Which quote of a card is showing, by `topic|party` (0 when absent). */
  private readonly at = signal<Readonly<Record<string, number>>>({});
  /** «Debate»: the topics in reading order, each with one card per programme that writes on it (its quote, which of how many) and the ones that do not. */
  readonly debate = computed(() => {
    const at = this.at(), chosen = this.chosen(), laws = this.lawsByTopic();
    return sortDebate(this.rows()).map(r => ({
      id: r.id, label: r.label, other: r.id.endsWith('.' + OTHER), holders: r.holders.length,
      cards: r.holders.map(c => {
        const qs = r.quotes[c], k = r.id + '|' + c, i = Math.min(at[k] ?? 0, qs.length - 1), m = qs[i];
        return { c, k, n: qs.length, i, m, lead: leadOf(m.q) };
      }),
      silent: chosen.filter(c => !r.holders.includes(c)),
      bills: (laws[r.id] ?? []).map(b => this.billView(b))
    }));
  });
  /** Show the next or the previous quote of one card. */
  step(k: string, d: number, n: number): void { this.at.update(a => ({ ...a, [k]: Math.max(0, Math.min(n - 1, (a[k] ?? 0) + d)) })); }
  readonly themeTotals = computed(() => {
    const d = this.data(), t = this.theme(); if (!d || !t) return [];
    return this.chosen().map(p => ({ code: p, n: measuresOf(this.entriesAll(), p, t.key).length }));
  });
  readonly keeps = computed(() => { const d = this.data(), t = this.theme(); return d && t ? stanceOf(this.entriesAll(), t.key, this.chosen(), 'mantem') : []; });
  readonly refuses = computed(() => { const d = this.data(), t = this.theme(); return d && t ? stanceOf(this.entriesAll(), t.key, this.chosen(), 'recusa') : []; });

  /** Bills of the Parliament by candidacy and theme (the Government's count for the party that forms it; the State Budget is no theme's). */
  readonly proposals = computed<Proposal[]>(() => {
    const raw = this.atos()?.acts, cands = this.cands()?.candidaturas; if (!raw || !cands) return [];
    const out: Proposal[] = [], hot = this.hotRows().map(h => ({ key: h.key, test: actTest(h) }));
    for (const r of raw) {
      const party = candOfAuthors(cands, r.authors), theme = THEME_SUBS.find(s => s.committees.includes(committeeCode(r.committee) ?? ''))?.key;
      if (!party || isBudget(r.title)) continue;
      if (theme) out.push({ party, theme, outcome: r.outcome });
      for (const h of hot) if (h.test(r.title)) out.push({ party, theme: h.key, outcome: r.outcome }); // a bill can be in its theme and in a hot subject
    }
    return out;
  });
  readonly haveActs = computed(() => this.proposals().length > 0);
  readonly parl = computed(() => {
    const t = this.theme(); if (!t) return [];
    return this.chosen().map(code => { const c = actsOf(this.proposals(), code, t.key); return { code, c, line: actsLine(c) }; });
  });
  readonly mine = computed(() => {
    const m = this.marks(), d = this.data(); if (!m.size || !d) return null;
    const label = new Map(this.allThemes().flatMap(t => t.topics.map(x => [x.id, x.label] as const)));
    return { n: m.size, labels: [...m].map(id => label.get(id) ?? id), overlap: interestOverlap(this.entriesAll(), m, this.codes()) };
  });

  readonly results = computed(() => {
    const d = this.data(); if (!d) return [];
    const rank = new Map(this.codes().map((c, i) => [c, i]));
    return search(d.entries, this.q()).sort((a, b) => rank.get(a.p)! - rank.get(b.p)! || a.g - b.g);
  });
  readonly profile = computed(() => {
    const d = this.data(), p = this.party(); if (!d || !p) return null;
    const weights = weightsOf(d.entries, p.code, d.themes), mineTopics = new Set(d.entries.filter(e => e.p === p.code).flatMap(e => e.a ?? []));
    return {
      p, weights, squares: waffle(weights), same: sharedTopics(d.entries, p.code, this.codes()),
      keeps: d.entries.filter(e => e.p === p.code && e.s === 'mantem').length, refuses: d.entries.filter(e => e.p === p.code && e.s === 'recusa').length,
      themes: [...d.themes].sort((a, b) => weights.findIndex(w => w.key === a.key) - weights.findIndex(w => w.key === b.key)).map(t => {
        const all = measuresOf(d.entries, p.code, t.key), c = actsOf(this.proposals(), p.code, t.key);
        return { t, color: this.themeColor(t.key), topics: t.topics.map(x => ({ ...x, n: all.filter(e => (e.a ?? []).includes(x.id)).length })).filter(x => x.n), all, keep: all.filter(e => e.s === 'mantem'), refuse: all.filter(e => e.s === 'recusa'), c, acts: actsLine(c), key: `${p.code}:${t.key}`, held: t.topics.filter(x => mineTopics.has(x.id)).length };
      })
    };
  });

  /* ---------- «Às cegas» ---------- */
  /** The file's own party order: the deal must not change with this visit's draw, or a reload would deal other cards. */
  private readonly fileCodes = computed(() => (this.data()?.parties ?? []).map(p => p.code));
  readonly topicLabel = computed(() => new Map(this.allThemes().flatMap(t => t.topics.map(x => [x.id, x.label] as const))));
  readonly gameTopics = computed(() => {
    const d = this.data(), t = this.allThemes().find(x => x.key === this.gameTheme()); if (!d || !t) return [];
    return t.topics.map(x => { const n = blindHolders(this.entriesAll(), x.id, this.fileCodes()).length; return { ...x, n, ok: n >= MIN_GAME_PARTIES }; });
  });
  /** The hot subjects first: they are what people argue about. */
  readonly gameTiles = computed(() => [...this.allThemes()].sort((a, b) => Number(this.hotRows().some(h => h.key === b.key)) - Number(this.hotRows().some(h => h.key === a.key))).map(t => ({ t, color: this.themeColor(t.key), mine: this.game().topics.filter(x => x.startsWith(t.key + '.')).length })));
  readonly rounds = computed(() => { const d = this.data(), g = this.game(); return d && g.step !== 'temas' ? dealRounds(this.entriesAll(), g.topics, this.fileCodes(), g.seed) : []; });
  readonly round = computed(() => this.rounds()[this.game().i] ?? null);
  readonly picked = computed(() => new Set(this.game().picked));
  readonly tally = computed(() => (this.game().step === 'fim' ? tallyAgree(this.rounds(), this.picked(), this.codes()) : []));
  readonly agreedTotal = computed(() => this.tally().reduce((s, t) => s + t.n, 0));
  readonly shownTotal = computed(() => this.tally().reduce((s, t) => s + t.of, 0));
  /** The headline of the end screen: who wrote most of what the reader agreed with, ties named together. */
  readonly gameHead = computed(() => {
    const t = this.tally(); if (!t.length) return '';
    if (!t[0].n) return 'Não marcaste nenhuma frase.';
    const top = t.filter(x => x.n === t[0].n && x.of === t[0].of).map(x => this.shortOf(x.code));
    return top.length === 1 ? `Concordaste mais com o programa de ${top[0]}` : `Empate entre ${top.slice(0, -1).join(', ')} e ${top[top.length - 1]}`;
  });

  private loadGame(): GameState {
    try { const g = JSON.parse(sessionStorage.getItem(GAME_KEY) ?? 'null'); if (g && g.v === 1 && Array.isArray(g.topics) && Array.isArray(g.picked)) return g; } catch { /* storage may be blocked */ }
    return newGame();
  }
  isTopicIn = (id: string): boolean => this.game().topics.includes(id);
  toggleTopic(id: string): void {
    this.game.update(g => { const has = g.topics.includes(id); if (!has && g.topics.length >= MAX_GAME_TOPICS) return g; return { ...g, topics: has ? g.topics.filter(x => x !== id) : [...g.topics, id] }; });
  }
  startGame(): void { this.game.update(g => (g.topics.length ? { ...g, step: 'ronda', i: 0, picked: [] } : g)); this.toTop(); }
  pickCard(id: string): void { this.game.update(g => ({ ...g, picked: g.picked.includes(id) ? g.picked.filter(x => x !== id) : [...g.picked, id] })); }
  nextRound(): void { this.game.update(g => (g.i + 1 < g.topics.length ? { ...g, i: g.i + 1 } : { ...g, step: 'fim' })); this.toTop(); }
  prevRound(): void { this.game.update(g => (g.i > 0 ? { ...g, i: g.i - 1 } : { ...g, step: 'temas' })); }
  restartGame(): void { const keep = this.game().topics; this.game.set({ ...newGame(), topics: keep }); this.toTop(); }
  newTopics(): void { this.game.set(newGame()); this.toTop(); }
  /** From the end of a game: «Comparar» with the parties the reader agreed with most, on the first topic's theme, with the topics marked. */
  compareFromGame(): void {
    const g = this.game(), theme = g.topics[0]?.split('.')[0] ?? null;
    this.marks.update(m => new Set([...m, ...g.topics]));
    this.row.set(null);
    this.go({ vista: null, tema: theme, p: compareAfter(this.tally()).join(','), a: null, b: null }); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /** The game's own top, not the page's: on a phone the hero would otherwise fill the screen again at every step. */
  private toTop(): void {
    setTimeout(() => { try { const el = document.getElementById('jogo'); if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 70), behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* not in a browser */ } }, 0);
  }
  /** A grey masked face (no party colour), for the quotes of the game before the reveal. */
  mask(i: number, r = 14): SafeHtml {
    const k = `mask|${i}|${r}`;
    let f = this.faces.get(k);
    if (!f) {
      const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25);
      f = this.san.bypassSecurityTrustHtml(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${pontos({ cx: w / 2, cy: r * 1.12, r, fill: PARTY_COLOR_FALLBACK, mouth: 'smile', blink: 3.2 + i * .7, delay: i * .5 })}</svg>`);
      this.faces.set(k, f);
    }
    return f;
  }

  constructor() {
    effect(() => { const g = this.game(); try { sessionStorage.setItem(GAME_KEY, JSON.stringify(g)); } catch { /* storage may be blocked */ } });
    // Marks live in this tab only (sessionStorage); a blocked store just means they are forgotten on reload.
    effect(() => { const m = this.marks(); try { sessionStorage.setItem(MARKS_KEY, JSON.stringify([...m])); } catch { /* storage may be blocked */ } });
  }
  private loadMarks(): ReadonlySet<string> {
    try { const v = JSON.parse(sessionStorage.getItem(MARKS_KEY) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []); } catch { return new Set(); }
  }

  /** A party's face (the explainer's «Pontos»), cached: our own SVG built from numbers and a fixed colour. */
  face(code: string, r = 16, mood: 'smile' | 'grin' = 'smile', wave = false): SafeHtml {
    const k = `${code}|${r}|${mood}|${wave}`;
    let f = this.faces.get(k);
    if (!f) {
      const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25), i = Math.max(0, this.codes().indexOf(code));
      f = this.san.bypassSecurityTrustHtml(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${pontos({ cx: w / 2, cy: r * 1.12, r, fill: this.colorOf(code), mouth: mood, wave, blink: 3.4 + (i % 5) * .6, delay: (i * .41) % 2.5 })}</svg>`);
      this.faces.set(k, f);
    }
    return f;
  }
  nameOf = (c: string): string => this.data()?.parties.find(p => p.code === c)?.name ?? c;
  shortOf = (c: string): string => this.data()?.parties.find(p => p.code === c)?.short ?? c;
  colorOf = (c: string): string => partyColor(c);
  themeOf = (k: string): ThemeRow | undefined => this.allThemes().find(t => t.key === k);
  themeColor = (k: string): string => { const s = THEME_SUBS.find(x => x.key === k); return s ? subColor(s) : HOT_COLORS[k] ?? PARTY_COLOR_FALLBACK; };
  sqColor = (k: string): string => this.themeColor(k);
  pdf = (c: string, page: number): string => `${this.data()?.parties.find(p => p.code === c)?.url ?? ''}#page=${page}`;
  segs = (c: ActCount) => (c.total ? [{ k: 'lei', n: c.lei, l: 'virou lei' }, { k: 'rejeitada', n: c.rejeitada, l: 'rejeitadas' }, { k: 'curso', n: c.curso, l: 'em curso' }].filter(s => s.n) : []);
  wfLabel = (ws: readonly { label: string; pct: number }[]): string => 'Propostas por tema: ' + ws.filter(w => w.pct).map(w => `${w.label} ${w.pct}%`).join(', ');
  isOpen = (k: string): boolean => this.open().has(k);
  toggle(k: string): void { this.open.update(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); }
  toggleRow(id: string): void { this.row.update(r => (r === id ? null : id)); }
  isMarked = (id: string): boolean => this.marks().has(id);
  mark(id: string): void { this.marks.update(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; }); }
  clearMarks(): void { this.marks.set(new Set()); }
  isChosen = (c: string): boolean => this.chosen().includes(c);
  /** The cell text of a count, for screen readers. */
  cellLabel = (c: string, n: number): string => `${this.nameOf(c)}: ${n ? n + (n === 1 ? ' proposta' : ' propostas') : 'nenhuma proposta'}`;
  onlyLabel = (c: string): string => `Só ${this.shortOf(c)}`;
  cols = (n: number): string => `--n:${n}`;
  noneLabels = (): string => this.groups().none.map(x => x.label).join(' · ');

  private go(params: Record<string, string | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }
  setView(v: View): void { this.row.set(null); this.go({ vista: v === 'debate' ? null : v, a: null, b: null }); }
  setTheme(k: string): void { this.row.set(null); this.go({ tema: k }); }
  setChosen(list: readonly string[]): void { this.row.set(null); this.go({ p: list.length === this.codes().length ? null : list.join(','), a: null, b: null }); }
  togglePartyChoice(c: string): void { this.setChosen(toggleChosen(this.chosen(), c)); }
  allParties(): void { this.setChosen(this.codes()); }
  /** Two parties only: the one clicked and the next of the draw that is not it (keeps the other chosen one). */
  onlyWith(c: string): void { const other = this.chosen().find(x => x !== c) ?? this.codes().find(x => x !== c)!; this.setChosen([c, other]); }
  setParty(c: string): void { this.go({ partido: c, vista: 'partido' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  /** From a party page: compare it with another party (the next in the draw), in this theme. */
  compareWith(c: string, theme: string | null): void {
    this.row.set(null); const other = this.codes().find(x => x !== c)!;
    this.go({ vista: null, tema: theme, p: [c, other].join(','), a: null, b: null }); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  setQuery(v: string): void { this.moreResults.set(false); this.go({ q: v.trim() || null }); }
}
