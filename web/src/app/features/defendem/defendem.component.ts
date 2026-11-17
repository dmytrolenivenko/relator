import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { pageTitle } from '../../core/site/page-title';
import { pontos } from '../vota-tu/pontos';
import { Act, Pledge } from '../vota-tu/ideias/ideias-scoring';
import { ActCount, RULE_DEFENDEM, RULE_PESO, SHOWN, actsLine, actsOf, drawOrder, duel, ideaMatrix, measuresOf, search, sharedIdeas, waffle, weightsOf } from './defendem';

interface PartyRow { code: string; name: string; color: string; self: { text: string; page: number }; pages: number; weights: Record<string, number>; source: { title: string; url: string } }
interface ThemeRow { key: string; label: string; color: string; ideas: { id: string; label: string }[] }
interface Fixture { demo: boolean; note: string; parties: PartyRow[]; themes: ThemeRow[]; pledges: (Pledge & { idea: string })[]; acts: Act[] }
type View = 'tema' | 'partido' | 'frente';

export const RULE_MATRIZ = 'Cada linha é uma ideia: junta as medidas de vários programas que pedem a mesma coisa. Uma marca quer dizer que o programa do partido tem pelo menos uma medida dessa ideia. Ninguém é posto à esquerda ou à direita: as colunas seguem a ordem sorteada desta visita.';
export const RULE_FRENTE = 'Junta as ideias do tema em três grupos: só no programa de um, nos dois, só no programa do outro. Uma ideia conta se o programa tiver pelo menos uma medida dela. Trocar os lados só troca as colunas: nenhum dos dois é a referência.';
export const RULE_IGUAL = 'Conta as ideias do programa deste partido que também aparecem no programa do outro. Não diz como votaram.';

/**
 * «O que defendem os partidos» (DEMO): what each party wrote in its program, word for word with the page. «Por tema» opens on the
 * «Quem defende o quê» grid (ideas × parties) and then the party cards; «Por partido» opens on the party's own words, its program as
 * 100 squares and who writes the same. Runs on invented data (demo/ideias-demo.json, shared with «Diz e faz») until the real programs
 * are read. The view lives in the address (?vista, ?tema, ?partido, ?q).
 */
@Component({
  selector: 'vp-defendem',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './defendem.component.html',
  styleUrl: './defendem.component.css'
})
export class DefendemComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly san = inject(DomSanitizer);
  private readonly title = pageTitle(() => 'O que defendem os partidos');
  private readonly qp = toSignal(this.route.queryParamMap);
  readonly data = toSignal(inject(HttpClient).get<Fixture>('demo/ideias-demo.json'));

  readonly ruleDefendem = RULE_DEFENDEM;
  readonly rulePeso = RULE_PESO;
  readonly ruleMatriz = RULE_MATRIZ;
  readonly ruleIgual = RULE_IGUAL;
  readonly ruleFrente = RULE_FRENTE;
  readonly shown = SHOWN;
  private readonly seed = Math.floor(Math.random() * 1e9);
  readonly open = signal<ReadonlySet<string>>(new Set());
  readonly row = signal<string | null>(null);
  /** The grid column being followed (the others dim) and the idea under the pointer (its holders' faces hop). Page-local, not in the address. */
  readonly follow = signal<string | null>(null);
  readonly hover = signal<string | null>(null);
  private readonly faces = new Map<string, SafeHtml>();

  readonly order = computed(() => drawOrder(this.data()?.parties ?? [], this.seed));
  readonly codes = computed(() => this.order().map(p => p.code));
  readonly view = computed<View>(() => { const v = this.qp()?.get('vista'); return v === 'partido' || v === 'frente' ? v : 'tema'; });
  readonly theme = computed(() => { const d = this.data(), k = this.qp()?.get('tema'); return d?.themes.find(t => t.key === k) ?? d?.themes[0]; });
  readonly party = computed(() => { const k = this.qp()?.get('partido'); return this.order().find(p => p.code === k) ?? this.order()[0]; });
  /** «Frente a frente»: A and B from the address, else the first two of this visit's draw; B never equals A. */
  readonly sideA = computed(() => { const k = this.qp()?.get('a'), o = this.order(); return o.find(p => p.code === k) ?? o[0]; });
  readonly sideB = computed(() => { const k = this.qp()?.get('b'), o = this.order(), a = this.sideA()?.code; return o.find(p => p.code === k && p.code !== a) ?? o.find(p => p.code !== a); });
  readonly q = computed(() => this.qp()?.get('q') ?? '');

  /** Theme tiles: how many ideas and how many measures each theme has across all programs. */
  readonly tiles = computed(() => (this.data()?.themes ?? []).map(t => ({ t, n: this.data()!.pledges.filter(m => m.theme === t.key).length })));
  readonly matrix = computed(() => { const d = this.data(), t = this.theme(); return d && t ? ideaMatrix(d.pledges, t.ideas, this.codes()) : []; });
  readonly themeCards = computed(() => {
    const d = this.data(), t = this.theme(); if (!d || !t) return [];
    return this.order().map(p => {
      const c = actsOf(d.acts, p.code, t.key);
      return { p, all: measuresOf(d.pledges, p.code, t.key), c, acts: actsLine(c), key: `${p.code}:${t.key}` };
    });
  });
  readonly duelRows = computed(() => {
    const d = this.data(), t = this.theme(), a = this.sideA(), b = this.sideB(); if (!d || !t || !a || !b) return null;
    const x = duel(d.pledges, t.ideas, a.code, b.code);
    return { a, b, t, x, total: x.onlyA.length + x.both.length + x.onlyB.length, actsA: actsLine(actsOf(d.acts, a.code, t.key)), actsB: actsLine(actsOf(d.acts, b.code, t.key)) };
  });
  /** Ideas in common across every theme, for the line under the two faces. */
  readonly duelAll = computed(() => {
    const d = this.data(), a = this.sideA(), b = this.sideB(); if (!d || !a || !b) return null;
    const x = duel(d.pledges, d.themes.flatMap(t => t.ideas), a.code, b.code);
    return { both: x.both.length, of: x.onlyA.length + x.both.length + x.onlyB.length };
  });
  /** Parties whose program holds the idea under the pointer: their faces in the grid header hop. */
  readonly hopping = computed(() => new Set(this.matrix().find(r => r.id === this.hover())?.holders ?? []));
  readonly followCount = computed(() => { const f = this.follow(); return f ? this.matrix().filter(r => r.quotes[f]).length : 0; });
  readonly duelCols = computed(() => {
    const v = this.duelRows(); if (!v) return [];
    return [
      { k: 'a', t: 'Só ' + this.shortOf(v.a.code), xs: v.x.onlyA, color: v.a.color },
      { k: 'both', t: 'Nos dois', xs: v.x.both, color: 'var(--ink)' },
      { k: 'b', t: 'Só ' + this.shortOf(v.b.code), xs: v.x.onlyB, color: v.b.color }
    ];
  });
  readonly profile = computed(() => {
    const d = this.data(), p = this.party(); if (!d || !p) return null;
    const weights = weightsOf(p.weights, d.themes);
    const held = new Set(d.pledges.filter(m => m.party === p.code).map(m => m.idea));
    return {
      p, weights, squares: waffle(weights),
      same: sharedIdeas(d.pledges, p.code, this.codes()),
      themes: [...d.themes].sort((a, b) => (p.weights[b.key] ?? 0) - (p.weights[a.key] ?? 0)).map(t => {
        const c = actsOf(d.acts, p.code, t.key);
        return { t, ideas: t.ideas.map(i => ({ ...i, on: held.has(i.id) })), all: measuresOf(d.pledges, p.code, t.key), c, acts: actsLine(c), key: `${p.code}:${t.key}` };
      })
    };
  });
  readonly results = computed(() => {
    const d = this.data(); if (!d) return [];
    const rank = new Map(this.codes().map((c, i) => [c, i]));
    return search(d.pledges, this.q()).sort((a, b) => rank.get(a.party)! - rank.get(b.party)! || a.page - b.page);
  });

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
  shortOf = (c: string): string => this.nameOf(c).replace(/^Partido (do |da |dos |das )?/, '');
  colorOf = (c: string): string => this.data()?.parties.find(p => p.code === c)?.color ?? '#8B958E';
  themeOf = (k: string): ThemeRow | undefined => this.data()?.themes.find(t => t.key === k);
  sqColor = (k: string): string => (k === 'outros' ? 'var(--line-strong)' : this.themeOf(k)?.color ?? 'var(--rest)');
  segs = (c: ActCount) => (c.total ? [{ k: 'lei', n: c.lei, l: 'virou lei' }, { k: 'rejeitada', n: c.rejeitada, l: 'rejeitadas' }, { k: 'curso', n: c.curso, l: 'em curso' }].filter(s => s.n) : []);
  wfLabel = (ws: readonly { label: string; pct: number }[]): string => 'Páginas por tema: ' + ws.map(w => `${w.label} ${w.pct}%`).join(', ');
  isOpen = (k: string): boolean => this.open().has(k);
  toggle(k: string): void { this.open.update(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); }
  toggleRow(id: string): void { this.row.update(r => (r === id ? null : id)); }

  private go(params: Record<string, string | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }
  setView(v: View): void { this.row.set(null); this.go({ vista: v === 'tema' ? null : v }); }
  setTheme(k: string): void { this.row.set(null); this.go({ tema: k }); }
  sel = (e: Event): string => (e.target as HTMLSelectElement).value;
  followCol(c: string): void { this.follow.update(f => (f === c ? null : c)); }
  /** The followed party holds that idea, for the row tint. */
  held = (r: { quotes: Record<string, unknown> }): boolean => { const f = this.follow(); return !!f && !!r.quotes[f]; };
  setSide(side: 'a' | 'b', c: string): void {
    const a = this.sideA()?.code, b = this.sideB()?.code;
    if (side === 'a') this.go(c === b ? { a: c, b: a ?? null } : { a: c, b: b ?? null });
    else this.go(c === a ? { b: c, a: b ?? null } : { b: c, a: a ?? null });
  }
  swap(): void { this.row.set(null); this.go({ a: this.sideB()?.code ?? null, b: this.sideA()?.code ?? null }); }
  /** From a party page or card: open «Frente a frente» with this party on the left. */
  face2face(c: string): void { this.row.set(null); const b = this.sideB()?.code; this.go({ vista: 'frente', a: c, b: b === c ? (this.order().find(p => p.code !== c)?.code ?? null) : b ?? null }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  setParty(c: string): void { this.go({ partido: c, vista: 'partido' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  compare(k: string): void { this.row.set(null); this.go({ tema: k, vista: null }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  setQuery(v: string): void { this.go({ q: v.trim() || null }); }
}
