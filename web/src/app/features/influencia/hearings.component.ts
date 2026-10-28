import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ClampDirective } from '../../core/clamp.directive';
import { InfluenceService } from '../../core/influence.service';
import { InfoComponent } from '../../core/info.component';
import { Hearing, HearingGroup } from '../../core/models/influence.models';
import { pageTitle } from '../../core/page-title';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/text';
import { FilterSheetComponent } from '../../shared/filter-sheet.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { FinHeadComponent, FinTab } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { LobbyNoteComponent } from './lobby-note.component';
import { lawPath } from './laws';
import { GROUPS, PAGE, counted, cutWords, hearingUrl, joined, monthLong, monthShort, nf, ownTap, phoneSignal, ptDate } from './influencia.util';

type Kind = 'audiencia' | 'audicao';

/** The screen's two lists, each its own address: who the committees called, and who asked to be received. */
const TABS: FinTab[] = [
  { key: 'audicao', label: 'Audições', note: 'a comissão chamou', link: '/audicoes' },
  { key: 'audiencia', label: 'Audiências', note: 'pediram para ser recebidos', link: '/audiencias' }
];

const TEXT: Record<Kind, { one: string; many: string; lede: string; info: string; title: string; description: string }> = {
  audicao: {
    one: 'audição', many: 'audições',
    lede: 'Quem cada comissão chamou para ouvir, com a data, o assunto e a lei a que se liga.',
    info: 'Uma audição é marcada pela comissão, que chama quem quer ouvir: membros do Governo, reguladores, associações, especialistas. Cada linha é um registo do ficheiro Atividades da Assembleia da República, com as entidades e o assunto como o ficheiro os escreve.',
    title: 'Audições das comissões',
    description: 'Quem as comissões parlamentares chamaram para ouvir: Governo, reguladores, associações e sindicatos, com a data, a comissão, o assunto e a lei, do ficheiro oficial da Assembleia da República.'
  },
  audiencia: {
    one: 'audiência', many: 'audiências',
    lede: 'Quem pediu para ser recebido por uma comissão, com a data, o assunto e o estado do pedido.',
    info: 'Uma audiência é pedida por quem quer ser ouvido: uma empresa, uma associação, um sindicato, uma embaixada, um grupo de cidadãos. É o mais perto do que a lei do lobby vai obrigar a publicar. Cada linha é um registo do ficheiro Atividades, com as entidades e o assunto como o ficheiro os escreve.',
    title: 'Audiências das comissões',
    description: 'Quem pediu para ser recebido pelas comissões parlamentares: empresas, associações, sindicatos e embaixadas, com a data, a comissão e o assunto, do ficheiro oficial da Assembleia da República.'
  }
};

/** Months drawn in the chart, the newest last. */
const MONTHS_SHOWN = 16;

/**
 * Audições (/audicoes) and Audiências (/audiencias): one screen, two tabs, from the Atividades file (tools/influence.mjs). Same
 * skeleton as Finanças (rule 28): head with the two lists as tabs, key numbers, one chart (each month split by who spoke, by the
 * fixed GROUP_RULE; a part filters the list), the filter bar, the rows. Everything stays listed: the groups only filter, they
 * never hide (the user, 26 Oct 2026). Every filter is in the address (?quem= ?q= ?comissao= ?mes= ?estado= ?lei=).
 */
@Component({
  selector: 'vp-hearings',
  standalone: true,
  imports: [RouterLink, ClampDirective, InfoComponent, SourceChipComponent, RevealDirective, FinHeadComponent, FinCountsComponent, FinNextComponent, LobbyNoteComponent, FilterSheetComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head section="influencia" screen="audicoes" [tabs]="tabs" [active]="kind()" [files]="[file()]">
        <span lede>{{ t().lede }}</span>
        <ng-container top>@if (counts(); as c) { <vp-fin-counts [items]="c" /> }</ng-container>
      </vp-fin-head>

      @if (file(); as f) {
        <section class="sec" aria-labelledby="h-who">
          <div class="section-head">
            <h2 id="h-who">Quem falou, mês a mês <small>legislatura {{ f.legislature }}</small></h2>
            <vp-src [items]="groupItems()" [title]="label() + ' por grupo'" />
          </div>
          <div class="wk-sum">
            <p class="wk-when"><b>{{ nf(all().length) }}</b> {{ t().many }}@if (months().length) { · {{ monthLong(months()[0].key) }} a {{ monthLong(months()[months().length - 1].key) }} }</p>
            <div class="wk-tiles">
              @for (g of groups(); track g.key) {
                <button type="button" class="wk-tile" [class.on]="group() === g.key" [attr.aria-pressed]="group() === g.key" (click)="go({ quem: group() === g.key ? null : g.key })">
                  <b [class.zero]="!g.n">{{ nf(g.n) }}</b><span><i [class]="g.cls"></i>{{ g.label }}</span>
                </button>
              }
            </div>
          </div>
          <div class="wk-chart dates" vpReveal role="group" [attr.aria-label]="label() + ' por mês e por grupo'">
            @for (c of chart(); track c.key; let i = $index; let last = $last) {
              <div class="wk-col" [class.now]="last">
                <span class="wk-n">{{ c.total }}</span>
                <div class="wk-stack grow-y" [style.height.%]="c.h" [style.--i]="i">
                  @for (s of c.segs; track s.key) {
                    @if (s.n) {
                      <button type="button" [class]="'wk-seg ' + s.cls" [style.flex-grow]="s.n" (click)="go({ mes: c.key, quem: s.key }, true)"
                        [title]="monthLong(c.key) + ' · ' + s.label + ': ' + s.n + '. Clica para ver a lista.'" [attr.aria-label]="monthLong(c.key) + ', ' + s.label + ': ' + s.n"></button>
                    }
                  }
                </div>
                <button type="button" class="wk-day" [class.on]="month() === c.key" (click)="go({ mes: month() === c.key ? null : c.key }, month() !== c.key)">{{ monthShort(c.key) }}</button>
              </div>
            }
          </div>
          <ul class="wk-legend">@for (g of groups(); track g.key) { <li><i [class]="g.cls"></i>{{ g.label }}</li> }</ul>
          <p class="hint how">Como ler <vp-info label="Como ler este gráfico">Cada coluna é um mês; as partes dizem quem falou, por uma regra fixa sobre o texto do registo: Governo (ministros e secretários de Estado), peticionários, parlamentos e embaixadas de outros países, e todas as outras organizações e pessoas. Clica numa parte ou num número acima para filtrar a lista. Nada é escondido: os grupos só filtram.</vp-info></p>
        </section>

        <span id="lista" class="anchor"></span>
        <div class="filter-bar"><vp-filter-sheet>
          <label class="search"><span class="sr-only">Procurar entidade ou assunto</span>
            <input type="search" autocomplete="off" [placeholder]="phone() ? 'Procurar entidade ou assunto' : 'Procurar entidade ou assunto — ex.: Ordem dos Médicos, habitação'" [value]="q()" (input)="go({ q: $any($event.target).value.trim() || null })">
          </label>
          <label><span class="sr-only">Quem falou</span>
            <select (change)="go({ quem: $any($event.target).value || null })">
              <option value="" [selected]="!group()">Todos os grupos</option>
              @for (g of groups(); track g.key) { <option [value]="g.key" [selected]="group() === g.key">{{ g.label }} ({{ g.n }})</option> }
            </select>
          </label>
          <label><span class="sr-only">Comissão</span>
            <select (change)="go({ comissao: $any($event.target).value || null })">
              <option value="" [selected]="!committee()">Todas as comissões</option>
              @for (c of committees(); track c.value) { <option [value]="c.value" [selected]="committee() === c.value">{{ f.committees[c.value] }} ({{ c.count }})</option> }
            </select>
          </label>
          <label><span class="sr-only">Mês</span>
            <select (change)="go({ mes: $any($event.target).value || null })">
              <option value="" [selected]="!month()">Todos os meses</option>
              @for (m of monthOptions(); track m.value) { <option [value]="m.value" [selected]="month() === m.value">{{ monthLong(m.value) }} ({{ m.count }})</option> }
            </select>
          </label>
          @if (kind() === 'audiencia') {
            <label><span class="sr-only">Estado do pedido</span>
              <select (change)="go({ estado: $any($event.target).value || null })">
                <option value="" [selected]="!status()">Todos os estados</option>
                @for (s of statuses(); track s.value) { <option [value]="s.value" [selected]="status() === s.value">{{ s.value }} ({{ s.count }})</option> }
              </select>
            </label>
          }
          <label><span class="sr-only">Ligadas a uma lei</span>
            <select (change)="go({ lei: $any($event.target).value || null })">
              <option value="" [selected]="!withLaw()">Com ou sem lei</option>
              <option value="1" [selected]="withLaw()">Só ligadas a uma lei ({{ nf(linked()) }})</option>
            </select>
          </label>
          @if (active()) { <button type="button" class="reset" (click)="clear()">Limpar filtros</button> }
        </vp-filter-sheet></div>

        <section class="sec" aria-label="Lista">
          <p class="hits" role="status"><b>{{ nf(filtered().length) }}</b> {{ filtered().length === 1 ? t().one : t().many }}@if (active()) { de {{ nf(all().length) }} }@if (group(); as g) { · {{ groupLabel(g) }} }@if (month(); as m) { · {{ monthLong(m) }} }@if (law(); as i) { @if (f.initiatives[i]; as ini) { · sobre <a [routerLink]="lawPath(ini.stage)" [queryParams]="{ abrir: i }">{{ ini.type }} {{ ini.number }}</a> } }
            <vp-src [items]="shownItems()" [title]="label() + ' com estes filtros'" />
            <vp-info label="Sobre esta lista">{{ t().info }} Não se liga nenhuma organização a outras páginas pelo nome.</vp-info></p>
          <vp-lobby-note>Só o que passa pelas comissões do Parlamento. Com a lei do lobby, cada entidade pública publica as reuniões que concede.</vp-lobby-note>
          <ul class="items">
            @for (h of filtered().slice(0, limit()); track h.id) {
              <!-- On a phone the item is three short lines and opens in place on a tap: the whole subject, the committee, the links. -->
              @let shut = phone() && !open().has(h.id);
              <li [class.tap]="phone()" [class.on]="phone() && open().has(h.id)" [attr.tabindex]="phone() ? 0 : null" [attr.aria-expanded]="phone() ? open().has(h.id) : null"
                (click)="phone() && ownTap($event) && toggle(h.id)" (keydown.enter)="phone() && ownTap($event) && toggle(h.id)">
                <p class="item-meta">
                  <b>{{ ptDate(h.date) }}</b>
                  @if (h.c) { <span class="com">{{ f.committees[h.c] }}</span> }
                  <span class="grp"><i [class]="groupCls(h.g)"></i>{{ groupLabel(h.g) }}</span>
                  @if (h.status && h.status !== 'Concedida') { <span class="status">{{ h.status }}</span> }
                </p>
                @if (shut) { <p class="who">{{ cutWords(joined(h.who), 64) }}</p> }
                @else { <p class="who">@for (w of h.who; track $index; let last = $last) {<span>{{ w }}</span>@if (!last) {<span class="sep" aria-hidden="true">·</span>}}</p> }
                @if (h.subject) {
                  <p class="subject" [class.clamp-3]="!open().has(h.id)" (vpClamp)="hidden(h.id, $event)">{{ shut ? cutWords(h.subject, 84) : h.subject }}</p>
                  @if (cut().has(h.id) || open().has(h.id)) {
                    <button type="button" class="clamp-toggle" (click)="toggle(h.id)">{{ open().has(h.id) ? 'Mostrar menos' : 'Mostrar tudo' }}</button>
                  }
                }
                @if (h.c) { <p class="ph-com">{{ f.committees[h.c] }}</p> }
                <p class="item-links">
                  @for (i of h.ini; track i) {
                    @if (f.initiatives[i]; as ini) { <a [routerLink]="lawPath(ini.stage)" [queryParams]="{ abrir: i }">{{ ini.type }} {{ ini.number }}@if (ini.stage) { <span class="fase">· {{ ini.stage.label }}</span> } ›</a> }
                  }
                  <a [href]="url(h.id)" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a>
                  <span class="n">{{ h.n }}</span>
                </p>
              </li>
            } @empty {
              <li><p class="hint">Nenhum registo com estes filtros. <button type="button" class="link" (click)="clear()">Limpar filtros</button></p></li>
            }
          </ul>
          @if (filtered().length > limit()) {
            <button type="button" class="more" (click)="limit.set(limit() + page)">Ver mais {{ nf(min(page, filtered().length - limit())) }}<span>faltam {{ nf(filtered().length - limit()) }}</span></button>
          }
        </section>

        <vp-fin-next section="influencia" screen="audicoes">Fonte: Assembleia da República, ficheiro Atividades (audições e audiências) e Atividade dos Deputados (nomes das comissões).</vp-fin-next>
      } @else {
        <p class="hint" data-loading>A carregar…</p>
      }
    </div>
  `,
  styleUrls: ['./influencia-list.css'],
  styles: `
    .grp { display: inline-flex; align-items: center; gap: 5px; }
    .grp i { width: 8px; height: 8px; border-radius: 2px; }
    .fase { font-weight: 400; color: var(--muted); }
    .item-links .n { margin-left: auto; font-size: 12.5px; color: var(--muted); }
    .wk-tile.on { border-color: var(--green); background: var(--green-soft); }
    .wk-day.on { color: var(--green); font-weight: 600; text-decoration: underline; }
    .ph-com { display: none; }
    @media (max-width: 560px) {
      .items > li.tap .item-meta .com, .items > li.tap .clamp-toggle, .item-links .n { display: none; }
      .items > li.tap .who { font-size: 16px; }
      .items > li.tap .subject.clamp-3 { -webkit-line-clamp: 2; color: var(--muted); }
      .items > li.on .ph-com { display: block; margin: 0; font-size: 13px; color: var(--muted); }
      .items .item-meta { margin: 0; }
      /* Line 1 is the date and who spoke: the group's colour, as in the chart's legend. */
      .grp i.ok { background: var(--green-2); }
      .grp i.no { background: #8E9891; }
      .grp i.wait { background: repeating-linear-gradient(135deg, #8E9891 0 2px, var(--surface) 2px 4px); outline: 1px solid var(--line-strong); }
      .item-links .fase { margin-inline: 4px; }
    }
  `
})
export class HearingsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly file = toSignal(inject(InfluenceService).file$);
  readonly kind = signal<Kind>(this.route.snapshot.data['kind'] === 'audiencia' ? 'audiencia' : 'audicao');
  readonly t = computed(() => TEXT[this.kind()]);
  readonly label = computed(() => this.kind() === 'audiencia' ? 'Audiências' : 'Audições');
  readonly tabs = TABS;
  readonly nf = nf;
  readonly ptDate = ptDate;
  readonly monthLong = monthLong;
  readonly monthShort = monthShort;
  readonly min = Math.min;
  readonly page = PAGE;
  readonly lawPath = lawPath;
  readonly limit = signal(PAGE);
  readonly phone = phoneSignal();
  readonly ownTap = ownTap;
  readonly cutWords = cutWords;
  readonly joined = joined;

  private readonly params = toSignal(this.route.queryParamMap.pipe(map(p => ({
    quem: p.get('quem') ?? '', q: p.get('q') ?? '', comissao: p.get('comissao') ?? '', mes: p.get('mes') ?? '',
    estado: p.get('estado') ?? '', ini: p.get('ini') ?? '', lei: p.get('lei') === '1' || p.get('iniciativa') === '1'
  }))), { requireSync: true });
  readonly group = computed(() => GROUPS.some(g => g.key === this.params().quem) ? this.params().quem as HearingGroup : '');
  readonly q = computed(() => this.params().q);
  readonly committee = computed(() => this.params().comissao);
  readonly month = computed(() => this.params().mes);
  readonly status = computed(() => this.params().estado);
  readonly withLaw = computed(() => this.params().lei);
  /** One law: the hearings its record cites (from its footprint on Em discussão or Leis). */
  readonly law = computed(() => this.params().ini);

  readonly all = computed((): Hearing[] => { const f = this.file(); return f ? (this.kind() === 'audiencia' ? f.audiencias : f.audicoes) : []; });
  private readonly haystack = computed(() => new Map(this.all().map(h => [h.id, fold(`${joined(h.who)} ${h.subject} ${h.n}`)])));
  readonly committees = computed(() => counted(this.all().map(h => h.c)));
  readonly monthOptions = computed(() => counted(this.all().map(h => h.date?.slice(0, 7))).sort((a, b) => b.value.localeCompare(a.value)));
  readonly statuses = computed(() => counted(this.all().map(h => h.status)));
  readonly linked = computed(() => this.all().filter(h => h.ini.length).length);
  readonly groups = computed(() => GROUPS.map(g => ({ ...g, n: this.all().filter(h => h.g === g.key).length })));

  readonly active = computed(() => [this.group(), this.q(), this.committee(), this.month(), this.status(), this.withLaw(), this.law()].filter(Boolean).length);
  readonly filtered = computed(() => {
    const q = fold(this.q()), hay = this.haystack();
    return this.all().filter(h =>
      (!this.group() || h.g === this.group()) &&
      (!q || hay.get(h.id)!.includes(q)) &&
      (!this.committee() || h.c === this.committee()) &&
      (!this.month() || (h.date ?? '').startsWith(this.month())) &&
      (!this.status() || h.status === this.status()) &&
      (!this.withLaw() || h.ini.length > 0) &&
      (!this.law() || h.ini.includes(this.law())));
  });

  /** The newest months, each split by group; the chart is the whole list, not the filtered one (it is the way in). */
  readonly months = computed(() => {
    const by = new Map<string, Record<HearingGroup, number>>();
    for (const h of this.all()) {
      const m = h.date?.slice(0, 7);
      if (!m) continue;
      if (!by.has(m)) by.set(m, { outros: 0, governo: 0, peticao: 0, externo: 0 });
      by.get(m)![h.g]++;
    }
    return [...by].sort(([a], [b]) => a.localeCompare(b)).slice(-MONTHS_SHOWN).map(([key, n]) => ({ key, n }));
  });
  readonly chart = computed(() => {
    const ms = this.months(), top = Math.max(1, ...ms.map(m => Object.values(m.n).reduce((s, x) => s + x, 0)));
    return ms.map(m => {
      const total = Object.values(m.n).reduce((s, x) => s + x, 0);
      return { key: m.key, total, h: 100 * total / top, segs: GROUPS.map(g => ({ key: g.key, label: g.label, cls: g.cls, n: m.n[g.key] })) };
    });
  });

  readonly counts = computed((): FinCount[] | null => {
    const f = this.file();
    if (!f) return null;
    const outros = this.all().filter(h => h.g === 'outros').length;
    return [
      { n: nf(this.all().length), label: `${this.t().many} na legislatura ${f.legislature}`, info: this.t().info },
      { n: nf(outros), label: 'com organizações e pessoas', info: 'Sem o Governo, os peticionários e as visitas de parlamentos e embaixadas de outros países: o que mais se aproxima de quem procura influenciar uma lei. A regra é fixa e está nas fontes; todos os registos continuam na lista.' },
      { n: nf(this.linked()), label: 'ligadas a uma lei', info: 'Só quando o registo da lei, no ficheiro de Iniciativas, cita o identificador desta audição ou audiência. Cada uma abre a pegada dessa lei em Leis.' }
    ];
  });

  readonly groupItems = computed((): ReceiptItem[] => {
    const f = this.file();
    if (!f) return [];
    const src = this.kind() === 'audiencia' ? f.src.audiencias : f.src.audicoes;
    return [
      { label: `${this.label()} na legislatura`, value: nf(this.all().length), src },
      ...this.groups().map(g => ({ label: g.label, value: nf(g.n), src: f.src.groups })),
      { label: 'Nome de cada comissão', value: `${Object.keys(f.committees).length} comissões e grupos de trabalho`, src: f.src.committees }
    ];
  });
  readonly shownItems = computed((): ReceiptItem[] => {
    const f = this.file();
    if (!f) return [];
    return [{ label: `${this.label()} com estes filtros`, value: nf(this.filtered().length), src: this.kind() === 'audiencia' ? f.src.audiencias : f.src.audicoes }];
  });

  groupLabel(g: string): string { return GROUPS.find(x => x.key === g)?.label ?? g; }
  groupCls(g: string): string { return GROUPS.find(x => x.key === g)?.cls ?? ''; }

  /* ---------- long subjects: 3 lines, then "Mostrar tudo" */
  readonly open = signal(new Set<string>());
  readonly cut = signal(new Set<string>());
  hidden(id: string, on: boolean): void { const s = new Set(this.cut()); on ? s.add(id) : s.delete(id); this.cut.set(s); }
  toggle(id: string): void { const s = new Set(this.open()); s.has(id) ? s.delete(id) : s.add(id); this.open.set(s); }

  url(id: string): string { return hearingUrl(this.kind(), id); }

  /** `toList`: a pick in the chart (not its undo) also takes the reader down to the list it filtered, like the other pages. */
  go(q: Record<string, string | null>, toList = false): void {
    this.limit.set(PAGE);
    // The list's anchor is already on the page: move at the click, not after the navigation (a pause, then a jump).
    if (toList) document.getElementById('lista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void this.router.navigate([], { relativeTo: this.route, queryParams: { ...q, iniciativa: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  clear(): void { this.go({ quem: null, q: null, comissao: null, mes: null, estado: null, lei: null, ini: null }); }

  private readonly title = pageTitle(() => this.t().title, () => this.t().description);
}
