import { Component, computed, inject } from '@angular/core';
import { IconComponent } from '../../core/ui/icon.component';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/data/influence.service';
import { pageTitle } from '../../core/site/page-title';
import { euType, orgColor, orgTypeKey } from '../../core/site/org-types';
import { SECTIONS } from '../../core/site/sections';
import { THEME_GREY, Theme, committeeThemeByName, themeKey } from '../../core/site/themes';
import { InfluenceFile } from '../../core/models/influence.models';
import { MiniViz, MiniVizComponent } from '../../shared/mini-viz.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { LAW_STEPS, daysBetween, nextStep } from './lobby-law';
import { Law, diplomaWords, diplomasOf, lawsOf } from './laws';
import { GROUPS, longDate, moneyShort, nf, shortDate, shortName, todayIso } from './influencia.util';

const unit = (one: string, many: string) => (n: number): string => `${nf(n)} ${n === 1 ? one : many}`;

/** "Altera o Estatuto dos Tribunais…, o Código…" → "Altera o Estatuto dos Tribunais…": a law's title to its first clause, for a card row. */
const shortTitle = (t: string): string => { const s = t.split(/, | \(/)[0].trim(); return s.length > 70 ? s.slice(0, 68).replace(/\s+\S*$/, '') + '…' : s; };

/** The three themes with most of these laws (each law in the theme of its first committee, themes.ts), as a card's rows. */
function themeRows(laws: Law[], text: (n: number) => string): MiniViz {
  const by = new Map<Theme | null, number>();
  for (const l of laws) { const t = committeeThemeByName(l.committees[0]); by.set(t, (by.get(t) ?? 0) + 1); }
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 3), max = Math.max(1, top[0]?.[1] ?? 1);
  return { kind: 'rows', rows: top.map(([t, n]) => ({ label: t?.label ?? 'Sem tema', pct: 100 * n / max, text: text(n), color: t?.color ?? THEME_GREY })) };
}

/** The colour of each hearing group, as in the Audições chart (.wk-seg.ok/.no/.wait/.ext). */
const GROUP_COLOR: Record<string, string> = { ok: 'var(--amount)', no: 'var(--none)', wait: 'var(--rest)', ext: 'var(--ext)' };

/**
 * Influência: the landing page of "who influences", built as /financas. One line that answers (what is open to everyone today),
 * one card per screen in the order of the strip
 * (five), the same shape as Finanças' (.hub-cards.five): its name, one number, and three rows that answer it —
 * the laws published by theme (each diploma once), what is open to your opinion, who spoke by group (never a ranking of who was
 * heard most), who declares most in Brussels, the law's next dates.
 * The whole card is one link to its screen; nothing inside it is a link of its own.
 */
@Component({
  selector: 'vp-influencia',
  standalone: true,
  host: { '[style.--sec]': 'tint' },
  imports: [RouterLink, IconComponent, MiniVizComponent, RevealDirective, CheckedTagComponent],
  template: `
    <div class="hub">
      <vp-checked [files]="[file(), euFile()]" />
      <header class="hub-head">
        <h1 style="view-transition-name: vt-sec-influencia">Influência</h1>
        <p class="lede">
          @if (open(); as o) { @if (o.n) { Podes dar a tua opinião sobre <a routerLink="/em-discussao" [queryParams]="{ ver: 'consulta' }"><b>{{ nf(o.n) }} {{ o.n === 1 ? 'lei' : 'leis' }}</b></a> hoje. } }
          Quem o Parlamento ouve sobre cada lei, e quem faz lobby.
        </p>
      </header>

      <ul class="hub-cards five" vpReveal>
        <li><a class="hub-card" routerLink="/leis">
          <span class="hub-k"><vp-icon name="leis" />{{ screen('leis').label }}</span>
          @if (leis(); as l) {
            <p class="hub-n"><b>{{ nf(l.laws) }}</b> {{ l.words }} com registo de quem foi ouvido</p>
            <div class="hub-viz"><vp-mini-viz [viz]="l.viz" label="As leis publicadas por tema, os três temas com mais" /></div>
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
            <div class="hub-viz"><vp-mini-viz [viz]="a.viz" label="As audições e audiências por grupo de quem falou" /></div>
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
    .steps .w { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    @media (max-width: 560px) { .steps li { grid-template-columns: 82px minmax(0, 1fr); } }
    /* A row's name takes two lines rather than "Diretor Executivo do Ser…" (styles.css cuts .hub-cards.five rows to one). */
    :host ::ng-deep .hub-cards.five .mv-row { align-items: start; }
    :host ::ng-deep .hub-cards.five .mv-row > span:first-child { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .steps li.next { color: var(--ink); }
    .steps li.next .d { color: var(--green); }
  `
})
export class InfluenciaComponent {
  /** The section's colour for the symbols on its cards (sections.ts). */
  readonly tint = SECTIONS.influencia.tint;
  private readonly influence = inject(InfluenceService);
  readonly file = toSignal(this.influence.file$);
  readonly euFile = toSignal(this.influence.eu$);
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

  /** The published initiatives as the diplomas they became, each once (laws.ts diplomasOf), by the theme of their first committee. */
  readonly leis = computed(() => {
    const laws = this.laws();
    if (!laws) return null;
    const d = diplomasOf(laws), words = diplomaWords(d, nf).replace(/^\S+ /, '') + (d.laws + d.resolutions === 1 ? ' publicada' : ' publicadas');
    return { laws: d.laws, words, viz: themeRows(d.first, unit('lei', 'leis')) };
  });

  /**
   * Bills and proposals still on their way (STAGE_RULE: no end yet). The chart is the one place a reader can be heard too: those
   * open to everyone's opinion today, closing soonest first, each opening its own row. With none open, the laws on their way by theme.
   */
  readonly discussao = computed(() => {
    const f = this.file(), laws = this.laws();
    if (!f || !laws) return null;
    const ids = new Set(laws.filter(l => !l.stage?.end).map(l => l.id));
    const open = f.consultations.filter(c => c.from && c.to && c.from <= this.today && this.today <= c.to && f.initiatives[c.ini])
      .sort((a, b) => a.to!.localeCompare(b.to!));
    const all = open.length;
    open.splice(3);
    if (!open.length) return { n: ids.size, cap: 'por tema', viz: themeRows(laws.filter(l => ids.has(l.id)), unit('projeto', 'projetos')) };
    const left = (to: string) => daysBetween(this.today, to) + 1, max = Math.max(...open.map(c => left(c.to!)));
    // Each consultation in the theme of its committee (themes.ts), named in the key.
    const viz: MiniViz = { kind: 'rows', rows: open.map(c => ({ label: shortTitle(f.initiatives[c.ini].title), pct: 100 * left(c.to!) / max,
      text: `até ${shortDate(c.to!).slice(0, -5)}`, color: committeeThemeByName(c.committee)?.color ?? THEME_GREY })),
      key: themeKey(open.map(c => committeeThemeByName(c.committee))) };
    return { n: ids.size, cap: `${nf(all)} ${all === 1 ? 'aberta' : 'abertas'} à tua opinião`, viz };
  });

  /**
   * Hearings and audiences, by who spoke (GROUP_RULE, the groups of the Audições chart): a split, never a ranking of who was heard
   * most (produto.md rule 9). The Government questioned by a committee is scrutiny, kept apart from organisations and people.
   */
  readonly audicoes = computed(() => {
    const f = this.file();
    if (!f) return null;
    const all = [...f.audicoes, ...f.audiencias], words = unit('registo', 'registos');
    const rows = GROUPS.map(g => ({ g, n: all.filter(h => h.g === g.key).length })).filter(r => r.n).slice(0, 3), max = Math.max(1, ...rows.map(r => r.n));
    const viz: MiniViz = { kind: 'rows', rows: rows.map(r => ({ label: r.g.label, pct: 100 * r.n / max, text: words(r.n), color: GROUP_COLOR[r.g.cls] })) };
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
