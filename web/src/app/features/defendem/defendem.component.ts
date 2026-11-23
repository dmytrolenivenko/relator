import { HttpClient } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { VotesService } from '../../core/data/votes.service';
import { VotesFile } from '../../core/models/vote.models';
import { InfoComponent } from '../../core/ui/info.component';
import { partyColor } from '../../core/site/party-colors';
import { pageTitle } from '../../core/site/page-title';
import { THEME_SUBS, committeeCode } from '../../core/site/themes';
import { PickComponent, PickOption } from '../../shared/pick.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { SwitchComponent } from '../../shared/switch.component';
import { Candidatura, candOfAuthors } from '../vota-tu/candidaturas';
import { RawAct, isBudget } from '../vota-tu/ideias/ideias-scoring';
import { pontos } from '../vota-tu/pontos';
import {
  ActCount, BillLite, Entry, HEAT_DAYS, HotRow, OTHER, Proposal, RULE_ASSUNTOS, RULE_CALOR, RULE_DEFENDEM, TOP_SUBJECTS, Topic, TopicRow, VOTE_LABEL,
  actsLine, actsOf, billsByTopic, dotSize, drawOrder, duel, euActs, heatBoard, leadOf, measuresOf, mergeHot, parseChosen, posOf, search,
  sortDebate, subjectBills, topicRows, voteGroups, voteMatch, weightsOf
} from './defendem';

/** A law as the page shows it: number, title, date, result, the EU acts it names, and how the parties voted. */
interface BillView { id: string; number: string; title: string; date: string; result: string; ok: boolean; eu: ReturnType<typeof euActs>; groups: { k: 'F' | 'A' | 'C'; label: string; parties: string[] }[]; positions: BillLite['positions'] }
interface PartyRow { code: string; name: string; short: string; title: string; url: string; pages: number; n: number }
interface ThemeRow { key: string; label: string; topics: Topic[] }
interface Dataset { parties: PartyRow[]; themes: ThemeRow[]; hot?: HotRow[]; entries: Entry[] }
type View = 'debate' | 'comparar' | 'partido';
type Pos = 'F' | 'A' | 'C' | null;

/** How many quotes a search shows before «ver mais». */
const SEARCH_SHOWN = 40;
/** Laws shown before «ver todas», in a list and in the grid. */
const BILLS_SHOWN = 3, GRID_BILLS = 6, DUEL_BILLS = 4, DUEL_TOPICS = 6;
const VIEWS: PickOption[] = [{ key: 'debate', label: 'Debate' }, { key: 'comparar', label: 'Comparar' }, { key: 'partido', label: 'Um partido' }];

/**
 * «O que defendem os partidos»: what each of the nine 2025 programmes proposes, word for word with the page (tools/programas/defendem-data.mjs),
 * in the site's list grammar (docs/design.md §7). One theme picker for the three views; the theme lives in the address (?tema).
 * «Debate» (default): a theme topic by topic: one column per party (how much it writes), then one quote per party, then the votes.
 *   Without ?tema it opens on «Sobre o que se fala agora», the themes ranked by laws that came into Parliament in 180 days.
 * «Comparar» (?vista=comparar): one grid, topics × parties, a dot sized by how much each writes, the votes of the theme's laws in the same columns.
 * «Um partido» (?vista=partido&partido=X): one programme by theme; a second party (?com=Y) turns it into «Frente a frente».
 * ?p limits Debate and Comparar to some parties (the Percurso links here with its finalists); ?q searches every programme.
 */
@Component({
  selector: 'vp-defendem',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, SwitchComponent, PickComponent, InfoComponent, RevealDirective],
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
  /** The votes file is shared with the rest of the site (cached by VotesService); fetched once the programmes are in. */
  readonly votesFile = signal<VotesFile | null | undefined>(undefined);

  readonly views = VIEWS;
  readonly ruleDefendem = RULE_DEFENDEM;
  readonly ruleAssuntos = RULE_ASSUNTOS;
  readonly ruleCalor = RULE_CALOR;
  readonly heatDays = HEAT_DAYS;
  readonly topSubjects = TOP_SUBJECTS;
  readonly billsShown = BILLS_SHOWN;
  readonly duelBills = DUEL_BILLS;
  readonly duelTopics = DUEL_TOPICS;
  readonly searchShown = SEARCH_SHOWN;
  readonly voteLabel = VOTE_LABEL;
  readonly lead = leadOf;
  private readonly seed = Math.floor(Math.random() * 1e9);
  /** Everything opened in place, by key (a quote, a party's other quotes, a list). */
  readonly open = signal<ReadonlySet<string>>(new Set());
  /** «Comparar»: the cell, topic row or law opened under the grid row. */
  readonly cell = signal<{ kind: 'row' | 'cell' | 'bill'; id: string; c?: string } | null>(null);
  readonly boardOpen = signal(false);
  readonly moreResults = signal(false);
  /** «Frente a frente»: which quote each side shows, by `topic|party`. */
  private readonly at = signal<Readonly<Record<string, number>>>({});
  private readonly faces = new Map<string, SafeHtml>();

  /* ---------- address ---------- */
  readonly order = computed(() => drawOrder(this.data()?.parties ?? [], this.seed));
  readonly codes = computed(() => this.order().map(p => p.code));
  readonly view = computed<View>(() => { const v = this.qp()?.get('vista'); return v === 'comparar' || v === 'partido' ? v : 'debate'; });
  readonly q = computed(() => this.qp()?.get('q') ?? '');
  /** The parties of Debate and Comparar: `?p=PS,AD` (or the old `?a=&b=`), else all, in this visit's order. */
  readonly chosen = computed(() => {
    const q = this.qp(), all = this.codes();
    const old = [q?.get('a'), q?.get('b')].filter((x): x is string => !!x).join(',');
    return parseChosen(q?.get('p') ?? old, all, all).sort((a, b) => all.indexOf(a) - all.indexOf(b));
  });
  readonly allChosen = computed(() => this.chosen().length === this.codes().length);
  /** Debate's one-party filter (`?quem`), only among the chosen. */
  readonly quem = computed(() => { const c = this.qp()?.get('quem'); return c && this.chosen().includes(c) ? c : null; });

  /* ---------- themes ---------- */
  private readonly themeOfCommittee = (c: string | null): string | null => THEME_SUBS.find(s => s.committees.includes(committeeCode(c) ?? ''))?.key ?? null;
  private readonly hotRows = computed(() => this.data()?.hot ?? []);
  readonly entriesAll = computed(() => { const d = this.data(); return d ? mergeHot(d.entries, this.hotRows()) : []; });
  readonly allThemes = computed<ThemeRow[]>(() => { const d = this.data(); return d ? [...d.themes, ...this.hotRows().map(h => ({ key: h.key, label: h.label, topics: h.topics }))] : []; });
  /** Every theme with its heat (laws in Parliament in HEAT_DAYS days), hottest first; heat unknown until the bills load, never invented. */
  readonly board = computed(() => {
    const d = this.data(); if (!d) return [];
    const acts = this.atos()?.acts.filter(a => !isBudget(a.title)).map(a => ({ title: a.title, date: a.date, committee: a.committee })) ?? null;
    return heatBoard(d.themes, this.hotRows(), this.entriesAll(), acts, this.themeOfCommittee, new Date());
  });
  readonly heatKnown = computed(() => this.board().some(s => s.recent !== null));
  readonly heatMax = computed(() => Math.max(1, ...this.board().map(s => s.recent ?? 0)));
  readonly boardView = computed(() => this.board().filter((_, i) => this.boardOpen() || i < TOP_SUBJECTS));
  readonly temaSet = computed(() => !!this.qp()?.get('tema') && this.allThemes().some(t => t.key === this.qp()?.get('tema')));
  readonly theme = computed<ThemeRow | undefined>(() => {
    const all = this.allThemes(), k = this.qp()?.get('tema');
    return all.find(t => t.key === k) ?? all.find(t => t.key === this.board()[0]?.key) ?? all[0];
  });
  readonly isHot = (k: string): boolean => this.hotRows().some(h => h.key === k);
  /** The picker: the hot themes as buttons (PC), the other 13 in «Outros temas»; on a phone, one list with all of them. */
  readonly hotSubjects = computed(() => this.board().filter(s => s.hot));
  readonly otherOptions = computed<PickOption[]>(() => [{ key: '', label: 'Outros temas' }, ...this.board().filter(s => !s.hot).map(s => ({ key: s.key, label: s.label, count: s.recent }))]);
  readonly allOptions = computed<PickOption[]>(() => this.board().map(s => ({ key: s.key, label: s.label, count: s.recent })));
  readonly otherValue = computed(() => { const k = this.theme()?.key ?? ''; return this.isHot(k) ? '' : k; });
  readonly themeTotal = computed(() => { const t = this.theme(); return t ? this.entriesAll().filter(e => e.t.includes(t.key)).length : 0; });

  /* ---------- votes ---------- */
  private readonly subjectLaws = computed<BillLite[]>(() => {
    const f = this.votesFile(), t = this.theme(); if (!f || !t) return [];
    const hot = this.hotRows().find(h => h.key === t.key);
    const lite: BillLite[] = f.votes.filter(v => v.kind === 'lei').map(v => ({
      id: v.id, number: v.number, title: v.title.value, authors: v.authors.names, result: (v.finalResult ?? v.result)?.value ?? null,
      date: v.dates.finalGlobal ?? v.dates.generalidade ?? v.dates.entrada, committee: v.theme?.name ?? null, positions: v.vote.positions
    }));
    return subjectBills(lite, { key: t.key, hot: !!hot, acts: hot?.acts, actsNot: hot?.actsNot }, this.themeOfCommittee);
  });
  readonly laws = computed(() => this.subjectLaws().map(b => this.billView(b)));
  private readonly lawsByTopic = computed(() => { const t = this.theme(); return t ? billsByTopic(this.subjectLaws(), t.topics, t.key) : {}; });
  private billView(b: BillLite): BillView {
    const r = b.result ?? '';
    return {
      id: b.id, number: b.number, title: b.title, date: b.date ? dateLabel(b.date) : '', result: r, ok: /^Aprov/.test(r), eu: euActs(b.title), positions: b.positions,
      groups: voteGroups(b.positions, this.codes()).map(g => ({ k: g.k, label: VOTE_LABEL[g.k], parties: g.parties }))
    };
  }
  pos = (b: BillView, c: string): Pos => posOf(b.positions, c);

  /* ---------- Debate ---------- */
  readonly rows = computed(() => { const d = this.data(), t = this.theme(); return d && t ? topicRows(this.entriesAll(), t.key, t.topics, this.chosen()) : []; });
  readonly debateRows = computed(() => sortDebate(this.rows()));
  readonly topicOptions = computed<PickOption[]>(() => this.debateRows().map(r => ({ key: r.id, label: r.label })));
  readonly topic = computed<TopicRow | undefined>(() => { const rs = this.debateRows(), k = this.qp()?.get('topico'); return rs.find(r => r.id === k) ?? rs[0]; });
  readonly cols = computed(() => {
    const r = this.topic(); if (!r) return [];
    const max = Math.max(1, ...this.chosen().map(c => r.counts[c] ?? 0));
    return this.chosen().map(c => ({ code: c, n: r.counts[c] ?? 0, h: (100 * (r.counts[c] ?? 0)) / max }));
  });
  readonly quemOptions = computed<PickOption[]>(() => { const r = this.topic(); return [{ key: '', label: 'Todos' }, ...this.chosen().map(c => ({ key: c, label: this.shortOf(c), count: r?.counts[c] ?? 0, color: this.colorOf(c) }))]; });
  /** The quote rows: one per party that writes on the topic (all of its quotes when it is the filter, or opened). */
  readonly quoteRows = computed(() => {
    const r = this.topic(), only = this.quem(); if (!r) return [];
    return (only ? [only] : this.chosen()).filter(c => r.quotes[c]).map(c => {
      const qs = r.quotes[c], all = !!only || this.isOpen('more:' + r.id + ':' + c);
      return { c, n: qs.length, items: all ? qs : qs.slice(0, 1) };
    });
  });
  readonly silent = computed(() => { const r = this.topic(); return r ? this.chosen().filter(c => !r.counts[c]) : []; });
  /** The laws of the topic, or of the whole theme when none of its titles has the topic's words. */
  readonly topicLaws = computed(() => {
    const r = this.topic(); if (!r) return { list: [] as BillView[], ofTopic: false };
    const mine = (this.lawsByTopic()[r.id] ?? []).map(b => this.billView(b));
    return mine.length ? { list: mine, ofTopic: true } : { list: this.laws(), ofTopic: false };
  });

  /* ---------- Comparar ---------- */
  readonly gridRows = computed(() => sortDebate(this.rows()));
  readonly gridMax = computed(() => Math.max(1, ...this.gridRows().flatMap(r => this.chosen().map(c => r.counts[c] ?? 0))));
  dot = (n: number): number => dotSize(n, this.gridMax());
  readonly gridLaws = computed(() => this.laws().slice(0, GRID_BILLS));
  readonly gridCols = computed(() => `minmax(0, var(--lab)) repeat(${this.chosen().length}, minmax(0, 1fr))`);
  readonly openCell = computed(() => {
    const o = this.cell(); if (!o) return null;
    if (o.kind === 'bill') { const b = this.laws().find(x => x.id === o.id); return b ? { kind: 'bill' as const, id: o.id, b } : null; }
    const r = this.gridRows().find(x => x.id === o.id); if (!r) return null;
    if (o.kind === 'cell') { const qs = r.quotes[o.c!] ?? [], all = this.isOpen('cell:' + r.id + ':' + o.c); return { kind: 'cell' as const, id: o.id, r, c: o.c!, n: qs.length, items: all ? qs : qs.slice(0, 3) }; }
    return { kind: 'row' as const, id: o.id, r, firsts: r.holders.map(c => r.quotes[c][0]) };
  });
  toggleCell(kind: 'row' | 'cell' | 'bill', id: string, c?: string): void {
    this.cell.update(o => (o && o.kind === kind && o.id === id && o.c === c ? null : { kind, id, c }));
  }

  /* ---------- Um partido / Frente a frente ---------- */
  readonly party = computed(() => { const k = this.qp()?.get('partido'); return this.order().find(p => p.code === k) ?? this.order()[0]; });
  readonly other = computed(() => { const k = this.qp()?.get('com'), p = this.party(); return k && k !== p?.code ? this.order().find(x => x.code === k) ?? null : null; });
  readonly pair = computed(() => [this.party()?.code, this.other()?.code].filter((x): x is string => !!x));
  /** Parliament bills by candidacy and theme (the Government's count for the party that forms it; the State Budget is no theme's). */
  readonly proposals = computed<Proposal[]>(() => {
    const raw = this.atos()?.acts, cands = this.cands()?.candidaturas; if (!raw || !cands) return [];
    const out: Proposal[] = [];
    for (const r of raw) {
      const party = candOfAuthors(cands, r.authors), theme = this.themeOfCommittee(r.committee);
      if (party && theme && !isBudget(r.title)) out.push({ party, theme, outcome: r.outcome });
    }
    return out;
  });
  readonly profile = computed(() => {
    const d = this.data(), p = this.party(); if (!d || !p) return null;
    const weights = weightsOf(d.entries, p.code, d.themes), top = Math.max(1, ...weights.map(w => w.pct));
    return {
      p, rows: weights.filter(w => w.pct).map(w => {
        const t = d.themes.find(x => x.key === w.key)!, all = measuresOf(d.entries, p.code, w.key), c = actsOf(this.proposals(), p.code, w.key);
        return {
          key: w.key, label: w.label, pct: w.pct, w: (100 * w.pct) / top, n: all.length, c, acts: this.proposals().length ? actsLine(c) : '',
          topics: t.topics.map(x => ({ label: x.label, n: all.filter(e => (e.a ?? []).includes(x.id)).length })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 4),
          items: this.isOpen('pt:' + p.code + ':' + w.key + ':all') ? all : all.slice(0, 3)
        };
      })
    };
  });
  readonly duel = computed(() => {
    const t = this.theme(), [a, b] = this.pair(); if (!t || !b) return null;
    const rows = topicRows(this.entriesAll(), t.key, t.topics, [a, b]), d = duel(rows, a, b), at = this.at();
    const side = (r: TopicRow, c: string) => { const qs = r.quotes[c]; if (!qs) return null; const k = r.id + '|' + c, i = Math.min(at[k] ?? 0, qs.length - 1); return { k, i, n: qs.length, m: qs[i] }; };
    const all = this.isOpen('duel:topics');
    return {
      a, b, na: measuresOf(this.entriesAll(), a, t.key).length, nb: measuresOf(this.entriesAll(), b, t.key).length, both: d.both,
      topics: t.topics.length, more: Math.max(0, d.rows.length - DUEL_TOPICS),
      rows: (all ? d.rows : d.rows.slice(0, DUEL_TOPICS)).map(r => ({ id: r.id, label: r.label, only: r.counts[a] && r.counts[b] ? null : r.counts[a] ? a : b, a: side(r, a), b: side(r, b) })),
      neither: d.neither.map(r => r.label)
    };
  });
  readonly duelVotes = computed(() => {
    const [a, b] = this.pair(); if (!b) return null;
    const m = voteMatch(this.subjectLaws(), a, b), all = this.isOpen('duel:votes');
    return { same: m.same, total: m.rows.length, rows: (all ? m.rows : m.rows.slice(0, DUEL_BILLS)).map(r => ({ ...r, v: this.billView(r.bill) })) };
  });
  step(k: string, d: number, n: number): void { this.at.update(a => ({ ...a, [k]: Math.max(0, Math.min(n - 1, (a[k] ?? 0) + d)) })); }

  /* ---------- search ---------- */
  readonly results = computed(() => {
    const d = this.data(); if (!d) return [];
    const rank = new Map(this.codes().map((c, i) => [c, i]));
    return search(d.entries, this.q()).sort((a, b) => rank.get(a.p)! - rank.get(b.p)! || a.g - b.g);
  });

  constructor() {
    // The votes, once the programmes are in: the page reads first, the laws come in under it.
    effect(() => {
      if (!this.data() || this.votesFile() !== undefined) return;
      this.votesFile.set(null);
      this.votesSvc.file$.subscribe({ next: f => this.votesFile.set(f), error: () => this.votesFile.set(null) });
    }, { allowSignalWrites: true });
  }

  /** A party's face (the explainer's «Pontos»), cached: our own SVG built from numbers and a fixed colour. */
  face(code: string, r = 16, mood: 'smile' | 'grin' = 'smile'): SafeHtml {
    const k = `${code}|${r}|${mood}`;
    let f = this.faces.get(k);
    if (!f) {
      const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25), i = Math.max(0, this.codes().indexOf(code));
      f = this.san.bypassSecurityTrustHtml(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${pontos({ cx: w / 2, cy: r * 1.12, r, fill: this.colorOf(code), mouth: mood, blink: 3.4 + (i % 5) * .6, delay: (i * .41) % 2.5 })}</svg>`);
      this.faces.set(k, f);
    }
    return f;
  }
  nameOf = (c: string): string => this.data()?.parties.find(p => p.code === c)?.name ?? c;
  shortOf = (c: string): string => this.data()?.parties.find(p => p.code === c)?.short ?? c;
  colorOf = (c: string): string => partyColor(c);
  themeOf = (k: string): ThemeRow | undefined => this.allThemes().find(t => t.key === k);
  pdf = (c: string, page: number): string => `${this.data()?.parties.find(p => p.code === c)?.url ?? ''}#page=${page}`;
  propostas = (n: number): string => `${n} ${n === 1 ? 'proposta' : 'propostas'}`;
  posLabel = (k: Pos): string => (k ? VOTE_LABEL[k] : 'sem deputados');
  isOther = (id: string): boolean => id.endsWith('.' + OTHER);
  isOpen = (k: string): boolean => this.open().has(k);
  toggle(k: string): void { this.open.update(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); }
  segs = (c: ActCount) => [{ k: 'lei', n: c.lei }, { k: 'rejeitada', n: c.rejeitada }, { k: 'curso', n: c.curso }].filter(s => s.n);

  private go(params: Record<string, string | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }
  setView(v: string): void { this.cell.set(null); this.go({ vista: v === 'debate' ? null : v, a: null, b: null }); }
  setTheme(k: string): void { if (!k) return; this.cell.set(null); this.open.set(new Set()); this.go({ tema: k, topico: null }); }
  /** From «Sobre o que se fala agora»: open the theme and bring its first topic into view. */
  openTheme(k: string): void { this.setTheme(k); setTimeout(() => { try { document.getElementById('tema')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { /* not in a browser */ } }, 60); }
  setTopic(id: string): void { this.go({ topico: id }); }
  setQuem(c: string): void { this.go({ quem: c || null }); }
  allParties(): void { this.cell.set(null); this.go({ p: null, quem: null, a: null, b: null }); }
  /** «Um partido»: the first chosen is the page's party; tapping another adds it as the second (Frente a frente), replacing the older second;
   *  tapping the second again drops it; tapping the first while there is a second swaps them. */
  pickParty(c: string): void {
    const [a, b] = this.pair();
    if (c === a) { if (b) this.go({ partido: b, com: a }); return; }
    if (c === b) { this.go({ com: null }); return; }
    this.go(a ? { partido: a, com: c } : { partido: c, com: null });
  }
  setQuery(v: string): void { this.moreResults.set(false); this.go({ q: v.trim() || null }); }
  /** A party in a search result opens its page. */
  setParty(c: string): void { this.go({ vista: 'partido', partido: c, com: null, q: null }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  /** From a party's page: face to face with another party on one theme. */
  duelOn(theme: string): void { const a = this.party()?.code, b = this.codes().find(x => x !== a) ?? null; this.go({ tema: theme, com: b }); }
}

/** «2026-07-17» → «17 jul 2026». */
function dateLabel(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${+d} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+m - 1] ?? m} ${y}`;
}
