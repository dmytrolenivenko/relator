import { Component, computed, inject } from '@angular/core';
import { IconComponent } from '../../core/icon.component';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/influence.service';
import { pageTitle } from '../../core/page-title';
import { euType, orgColor, orgTypeKey } from '../../core/org-types';
import { SECTIONS } from '../../core/sections';
import { THEMES, THEME_GREY, Theme, committeeTheme, committeeThemeByName, themeKey } from '../../core/themes';
import { fold } from '../../core/text';
import { InfluenceFile } from '../../core/models/influence.models';
import { MiniViz, MiniVizComponent } from '../../shared/mini-viz.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { LAW_STEPS, daysBetween, nextStep } from './lobby-law';
import { inForce, lawsOf } from './laws';
import { longDate, moneyShort, nf, shortDate, shortName, todayIso } from './influencia.util';

/** Rows of a card's chart: the three names with most of something, the unit in the number ("23 leis"). */
function nameRows(counts: Map<string, { name: string; n: number }>, text: (n: number) => string): MiniViz {
  const top = [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'pt')).slice(0, 3), max = Math.max(1, top[0]?.n ?? 1);
  return { kind: 'rows', rows: top.map(e => ({ label: e.name, pct: 100 * e.n / max, text: text(e.n) })) };
}
const unit = (one: string, many: string) => (n: number): string => `${nf(n)} ${n === 1 ? one : many}`;

/** "Altera o Estatuto dos Tribunais…, o Código…" → "Altera o Estatuto dos Tribunais…": a law's title to its first clause, for a card row. */
const shortTitle = (t: string): string => { const s = t.split(/, | \(/)[0].trim(); return s.length > 70 ? s.slice(0, 68).replace(/\s+\S*$/, '') + '…' : s; };

/** Each name heard on the laws `test` keeps (opinions received, hearings and audiences citing the law), with how many laws: one per law. */
function heardOn(f: InfluenceFile, test: (id: string) => boolean): Map<string, { name: string; n: number }> {
  const by = new Map<string, { name: string; laws: Set<string> }>();
  const add = (id: string, who: string) => {
    if (!test(id)) return;
    const name = shortName(who), k = fold(name);
    let e = by.get(k);
    if (!e) by.set(k, e = { name, laws: new Set() });
    e.laws.add(id);
  };
  for (const o of f.opinions) for (const e of o.got) add(o.ini, e.who);
  for (const r of [...f.audicoes, ...f.audiencias]) for (const id of r.ini) for (const w of r.who) add(id, w);
  return new Map([...by].map(([k, e]) => [k, { name: e.name, n: e.laws.size }]));
}


/**
 * Influência: the landing page of "who influences", built as /financas. One line that answers (what is open to everyone today),
 * one card per screen in the order of the strip
 * (five), the same shape as Finanças' (.hub-cards.five): its name, one number, and three one-line rows that answer it with names —
 * the laws in force by theme, what is open to your opinion, who spoke most, who declares most in Brussels, the law's next dates.
 * The whole card is one link to its screen; nothing inside it is a link of its own.
 */
@Component({
  selector: 'vp-influencia',
  standalone: true,
  host: { '[style.--sec]': 'tint' },
  imports: [RouterLink, IconComponent, MiniVizComponent, RevealDirective],
  template: `
    <div class="hub">
      <header class="hub-head">
        <h1 style="view-transition-name: vt-sec-influencia">Influência</h1>
        <p class="lede">
          @if (open(); as o) { @if (o.n) { Pode dar a sua opinião sobre <a routerLink="/em-discussao" [queryParams]="{ ver: 'consulta' }"><b>{{ nf(o.n) }} {{ o.n === 1 ? 'lei' : 'leis' }}</b></a> hoje. } }
          Quem o Parlamento ouve sobre cada lei, e quem faz lobby.
        </p>
      </header>

      <ul class="hub-cards five" vpReveal>
        <li><a class="hub-card" routerLink="/leis">
          <span class="hub-k"><vp-icon name="leis" />{{ screen('leis').label }}</span>
          @if (leis(); as l) {
            <p class="hub-n"><b>{{ nf(l.n) }}</b> leis em vigor desta legislatura</p>
            <div class="hub-viz"><vp-mini-viz [viz]="l.viz" label="As leis em vigor por tema, os três temas com mais" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/em-discussao">
          <span class="hub-k"><vp-icon name="em-discussao" />{{ screen('em-discussao').label }}</span>
          @if (discussao(); as d) {
            <p class="hub-n"><b>{{ nf(d.n) }}</b> ainda no Parlamento · {{ d.cap }}</p>
            <div class="hub-viz"><vp-mini-viz [viz]="d.viz" [label]="d.cap" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/audicoes">
          <span class="hub-k"><vp-icon name="audicoes" />{{ screen('audicoes').label }}</span>
          @if (audicoes(); as a) {
            <p class="hub-n"><b>{{ nf(a.n) }}</b> audições e audiências</p>
            <div class="hub-viz"><vp-mini-viz [viz]="a.viz" label="As organizações e pessoas ouvidas mais vezes nas comissões, por tema da comissão" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/registo-ue">
          <span class="hub-k"><vp-icon name="registo-ue" />{{ screen('registo-ue').label }}</span>
          @if (eu(); as e) {
            <p class="hub-n"><b>{{ nf(e.n) }}</b> organizações portuguesas</p>
            <div class="hub-viz"><vp-mini-viz [viz]="e.viz" label="As organizações que declaram gastar mais em representação de interesses, por ano, por tipo de organização" /></div>
          } @else { <p class="hub-n"><b>—</b></p> }
        </a></li>
        <li><a class="hub-card" routerLink="/lei-do-lobby">
          <span class="hub-k"><vp-icon name="lei-do-lobby" /><span>{{ screen('lei-do-lobby').label }} <small class="tag">o que vem aí</small></span></span>
          @if (next) {
            <p class="hub-n"><b>{{ nf(days) }}</b> {{ days === 1 ? 'dia' : 'dias' }} até ao próximo passo</p>
          } @else { <p class="hub-n">A lei está toda em vigor.</p> }
          <ol class="hub-viz steps">
            @for (s of steps; track s.date; let i = $index) {
              <li [class.next]="i === 0"><span class="d">{{ shortDate(s.date) }}</span><span class="w">{{ s.what }}</span></li>
            }
          </ol>
        </a></li>
      </ul>

      @if (asOf(); as d) { <p class="note"><span>Dados do Parlamento de {{ longDate(d.ar) }}@if (d.eu) { · Registo UE de {{ longDate(d.eu) }} }</span></p> }
    </div>
  `,
  styles: `
    :host { display: block; }
    .lede b { color: var(--ink); font-weight: 600; }
    .lede a { text-decoration: none; }
    .lede a b { color: var(--green); }
    .note { margin: 0; color: var(--muted); font-size: 13px; }
    .tag { margin-left: 6px; padding: 2px 8px; border-radius: 999px; background: var(--green-soft); font-size: 12.5px; font-weight: 600; letter-spacing: 0; vertical-align: 3px; }
    /* The lobbying law's next dates, one line each like the other cards' rows; the next one in green. */
    .steps { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
    .steps li { display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: 10px; align-items: baseline; font-size: 12.5px; line-height: 1.25; color: var(--muted); }
    .steps .d { font-weight: 600; white-space: nowrap; }
    .steps .w { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    @media (max-width: 560px) { .steps li { grid-template-columns: 82px minmax(0, 1fr); } .steps .w { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; } }
    .steps li.next { color: var(--ink); }
    .steps li.next .d { color: var(--green); }
  `
})
export class InfluenciaComponent {
  /** The section's colour for the symbols on its cards (sections.ts). */
  readonly tint = SECTIONS.influencia.tint;
  private readonly influence = inject(InfluenceService);
  readonly file = toSignal(this.influence.file$);
  private readonly euFile = toSignal(this.influence.eu$);
  readonly nf = nf;
  readonly longDate = longDate;
  readonly shortDate = shortDate;
  private readonly today = todayIso();
  readonly next = nextStep(this.today);
  readonly days = this.next ? daysBetween(this.today, this.next.date) : 0;
  /** The next three dates of the law, the first sentence of each. */
  readonly steps = LAW_STEPS.filter(s => s.date >= this.today).slice(0, 3).map(s => ({ date: s.date, what: s.what.split('. ')[0].replace(/\.$/, '') + '.' }));

  private readonly title = pageTitle(
    () => 'Influência',
    () => 'Quem o Parlamento ouviu sobre cada lei, quem falou às comissões, as leis abertas a contributos de todos, o lobby português em Bruxelas e o que muda com a lei do lobby, com a fonte de cada registo.'
  );

  screen(key: string) { return SECTIONS.influencia.screens.find(s => s.key === key)!; }


  /** Every law of the file, once (laws.ts). */
  private readonly laws = computed(() => { const f = this.file(); return f ? lawsOf(f, this.today) : null; });

  readonly leis = computed(() => {
    const f = this.file(), laws = this.laws();
    if (!f || !laws) return null;
    // Each law in force once, in the theme of its first committee (themes.ts); the three themes with most laws.
    const live = laws.filter(inForce), by = new Map<Theme | null, number>();
    for (const l of live) { const t = committeeThemeByName(l.committees[0]); by.set(t, (by.get(t) ?? 0) + 1); }
    const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 3), max = Math.max(1, top[0]?.[1] ?? 1), words = unit('lei', 'leis');
    const viz: MiniViz = { kind: 'rows', rows: top.map(([t, n]) => ({ label: t?.label ?? 'Sem tema', pct: 100 * n / max, text: words(n), color: t?.color ?? THEME_GREY })) };
    return { n: live.length, viz };
  });

  /**
   * Bills and proposals still on their way (STAGE_RULE: no end yet). The chart is the one place a reader can be heard too: those
   * open to everyone's opinion today, closing soonest first, each opening its own row. With none open, who is heard on most of them.
   */
  readonly discussao = computed(() => {
    const f = this.file(), laws = this.laws();
    if (!f || !laws) return null;
    const ids = new Set(laws.filter(l => !l.stage?.end).map(l => l.id));
    const open = f.consultations.filter(c => c.from && c.to && c.from <= this.today && this.today <= c.to && f.initiatives[c.ini])
      .sort((a, b) => a.to!.localeCompare(b.to!));
    const all = open.length;
    open.splice(3);
    if (!open.length) return { n: ids.size, cap: 'quem foi mais ouvido', viz: nameRows(heardOn(f, id => ids.has(id)), unit('projeto', 'projetos')) };
    const left = (to: string) => daysBetween(this.today, to) + 1, max = Math.max(...open.map(c => left(c.to!)));
    // Each consultation in the theme of its committee (themes.ts), named in the key.
    const viz: MiniViz = { kind: 'rows', rows: open.map(c => ({ label: shortTitle(f.initiatives[c.ini].title), pct: 100 * left(c.to!) / max,
      text: `até ${shortDate(c.to!).slice(0, -5)}`, color: committeeThemeByName(c.committee)?.color ?? THEME_GREY })),
      key: themeKey(open.map(c => committeeThemeByName(c.committee))) };
    return { n: ids.size, cap: `${nf(all)} ${all === 1 ? 'aberta' : 'abertas'} à sua opinião`, viz };
  });

  /** Hearings and audiences, and the organisations and people (GROUP_RULE "outros") who spoke at most of them. */
  readonly audicoes = computed(() => {
    const f = this.file();
    if (!f) return null;
    // Who spoke most; each bar split by the theme of the committees that heard them (themes.ts), in the legend's order.
    const all = [...f.audicoes, ...f.audiencias], by = new Map<string, { name: string; n: number; themes: Map<Theme | null, number> }>();
    for (const r of all) if (r.g === 'outros') for (const name of new Set(r.who.map(shortName))) {
      const k = fold(name), t = committeeTheme(r.c);
      let e = by.get(k);
      if (!e) by.set(k, e = { name, n: 0, themes: new Map() });
      e.n++; e.themes.set(t, (e.themes.get(t) ?? 0) + 1);
    }
    const top = [...by.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'pt')).slice(0, 3), max = Math.max(1, top[0]?.n ?? 1);
    const order = [...THEMES, null], words = unit('vez', 'vezes');
    const viz: MiniViz = { kind: 'rows', rows: top.map(e => ({ label: e.name, pct: 100 * e.n / max, text: words(e.n),
      segs: order.filter(t => e.themes.has(t)).map(t => ({ share: e.themes.get(t)! / e.n, color: t?.color ?? THEME_GREY })) })),
      key: themeKey(top.flatMap(e => [...e.themes.keys()])) };
    return { n: all.length, viz };
  });

  /** Laws open to everyone's opinion today (CONSULTATION_RULE): the lede's answer. */
  readonly open = computed(() => {
    const f = this.file();
    return f ? { n: f.consultations.filter(c => c.from && c.to && c.from <= this.today && this.today <= c.to).length } : null;
  });

  /** The organisations that declare the highest lobbying costs, by the same value the Registo UE screen ranks on. */
  readonly eu = computed(() => {
    const e = this.euFile();
    if (!e) return null;
    const value = (c: { abs?: number; min?: number; max?: number } | null) => c ? c.abs ?? c.min ?? c.max ?? 0 : 0;
    const top = e.rows.filter(r => value(r.costs) > 0).sort((a, b) => value(b.costs) - value(a.costs) || a.name.localeCompare(b.name, 'pt')).slice(0, 3);
    const max = Math.max(1, value(top[0]?.costs ?? null));
    // Each organisation in the colour of its type (org-types.ts: the register's category).
    const viz: MiniViz = { kind: 'rows', rows: top.map(r => ({ label: shortName(r.name), pct: 100 * value(r.costs) / max, text: moneyShort(r.costs) ?? '',
      color: orgColor(euType(r.category)) })), key: orgTypeKey(top.map(r => euType(r.category))) };
    return { n: e.rows.length, viz };
  });

  readonly asOf = computed(() => {
    const f = this.file();
    return f ? { ar: f.generatedAt.slice(0, 10), eu: this.euFile()?.generatedAt.slice(0, 10) ?? null } : null;
  });
}
