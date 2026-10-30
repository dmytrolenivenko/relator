import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/influence.service';
import { InfoComponent } from '../../core/info.component';
import { pageTitle } from '../../core/page-title';
import { RevealDirective } from '../../shared/reveal.directive';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { FinHeadComponent } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { LAW_LISTS, LAW_STEPS, LAW_URLS, daysBetween, nextStep } from './lobby-law';
import { nf, phoneSignal, ptDate, todayIso } from './influencia.util';

/** The day the law came into force: what Parliament's committees published since then is the first list it shaped. */
const IN_FORCE = '2026-07-27';

/**
 * Lei do lobby (/lei-do-lobby): the lobbying law as a reader meets it. What changes and when (the calendar, from lobby-law.ts),
 * what becomes public and in which fields (the three lists), and what Relator already shows from files published today. Same
 * skeleton as the other Influência screens (rule 28). Its card on the strip says "O que vem aí": the law's lists join here. Only the "dias até" reads the viewer's clock. A list flips to
 * "Disponível" only when its open file exists and a pipeline reads it (lobby-law.ts `published`).
 */
@Component({
  selector: 'vp-lobby-law-page',
  standalone: true,
  imports: [NgTemplateOutlet, RouterLink, InfoComponent, RevealDirective, SourceChipComponent, FinHeadComponent, FinCountsComponent, FinNextComponent],
  template: `
    <div class="fin-page">
      <vp-fin-head section="influencia" screen="lei-do-lobby" [files]="[file()]">
        <span lede>A Lei n.º 5-A/2026 obriga quem decide a publicar com quem se reúne, e quem faz lobby a registar-se.</span>
        <ng-container top><vp-fin-counts [items]="counts()" /></ng-container>
      </vp-fin-head>

      <section class="sec" aria-labelledby="h-cal">
        <div class="section-head"><h2 id="h-cal">O calendário <small>de 2026 a 2028</small></h2></div>
        <ol class="cal" vpReveal>
          @for (s of steps; track s.date + s.what; let i = $index) {
            <li class="step fade" [class.done]="s.date < today" [class.next]="s === next" [style.--i]="i">
              <time [attr.datetime]="s.date">{{ ptDate(s.date) }}</time>
              <div class="step-body">
                <p>{{ s.what }}</p>
                <span class="law">@if (lawUrl(s.law); as u) { <a [href]="u" target="_blank" rel="noopener">Lei n.º {{ s.law }} ↗<span class="sr-only"> (Diário da República, abre noutro separador)</span></a> } @else { Lei n.º {{ s.law }} }@if (s === next) { <b class="soon">daqui a {{ days }} {{ days === 1 ? 'dia' : 'dias' }}</b> }</span>
              </div>
            </li>
          }
        </ol>
        <p class="hint how">Como ler <vp-info label="Sobre o calendário">As datas são as das duas leis: a Lei n.º 5-A/2026, de 28 de janeiro (a lei do lobby), e a Lei n.º 37-A/2026, de 28 de julho, que criou o Conselho de Gestão do RTRI e fixou o regime transitório. O passo seguinte conta-se pela data do seu dispositivo.</vp-info></p>
      </section>

      <section class="sec" aria-labelledby="h-lists">
        <div class="section-head"><h2 id="h-lists">O que passa a ser público</h2></div>
        <!-- A phone says the check once for the three lists, not once per list. -->
        @if (watch(); as w) { @if (!w.error && unpublished) { <p class="checked-all">Verificado a {{ w.when }}</p> } }
        <ul class="lists">
          @for (l of lists; track l.key) {
            <li>
              <p class="l-top"><span class="l-k">{{ l.label }}</span><span class="l-state" [class.live]="l.published">{{ l.published ? 'Disponível' : 'Ainda não publicado' }}</span></p>
              @if (!l.published && watch(); as w) { @if (!w.error) { <p class="l-checked">Verificado a {{ w.when }}</p> } }
              <p class="l-what">{{ l.what }}</p>
              <p class="l-who">{{ l.who }}</p>
              <p class="tags" aria-label="O que cada registo traz">@for (f of l.fields; track f) { <span>{{ f }}</span> }</p>
              <a class="l-go" [routerLink]="l.meanwhile.link">Até lá: {{ l.meanwhile.label }} ›</a>
            </li>
          }
        </ul>
        <details class="fold">
          <summary>O que a lei não diz</summary>
          <ul class="facts">
            <li>Não há uma lista central de reuniões: cada entidade publica no seu próprio site, pelo menos de três em três meses.</li>
            <li>As entidades públicas não são sancionadas por não publicar; as sanções são para quem representa interesses sem registo ou com dados falsos.</li>
            <li>A lei não obriga as entidades públicas a escrever o número de registo RTRI de quem recebem. O Governo escreve-o, pela Resolução do Conselho de Ministros n.º 167/2026.</li>
            <li>Os dados do RTRI são declarados pelos próprios representantes; não se sabe ainda se trazem o NIF.</li>
          </ul>
        </details>
      </section>

      <!-- On a phone, how Relator gets ready is a fold: only some readers want it. -->
      @if (phone()) {
        <details class="fold prep">
          <summary>Como o Relator se prepara</summary>
          <div class="fold-body">
            @if (watchItems().length) { <vp-src [items]="watchItems()" title="Verificação automática" /> }
            <ng-container *ngTemplateOutlet="prep" />
          </div>
        </details>
      } @else {
        <section class="sec" aria-labelledby="h-here">
          <div class="section-head"><h2 id="h-here">Como o Relator se prepara</h2>@if (watchItems().length) { <vp-src [items]="watchItems()" title="Verificação automática" /> }</div>
          <ng-container *ngTemplateOutlet="prep" />
        </section>
      }
      <ng-template #prep>
        @if (watch(); as w) {
          <p class="watch" [class.new]="w.unknown.length" [class.err]="w.error">
            @if (w.error) { Não foi possível verificar o catálogo de dados abertos do Parlamento na última atualização ({{ w.when }}). Volta a ser verificado na próxima. }
            @else if (w.unknown.length) { Há {{ w.unknown.length === 1 ? 'um conjunto novo' : w.unknown.length + ' conjuntos novos' }} no catálogo de dados abertos do Parlamento ({{ w.unknown.join(', ') }}), visto a {{ w.when }}. Entra aqui assim que tiver a sua regra de leitura. }
            @else { Verificado a {{ w.when }}: o catálogo de dados abertos do Parlamento tem {{ w.pages }} conjuntos de dados e nenhum é ainda o Registo de Transparência nem as reuniões. Volta a ser verificado em cada atualização. }
          </p>
        }
        <ul class="facts">
          <li>Cada lista da lei entra aqui no dia em que for publicada em ficheiro aberto, lida por uma regra fixa, com a fonte de cada linha. Se o ficheiro mudar de forma, a leitura para, em vez de mostrar dados errados.</li>
          <li>Uma organização só se liga a outra página por um número oficial: o número RTRI ou o NIF, nunca pela semelhança do nome.</li>
          <li>Uma reunião só se liga a uma lei quando o registo cita essa lei. Tudo o resto é «mesmo tema», nunca «influenciou».</li>
        </ul>
      </ng-template>

      <vp-fin-next section="influencia" screen="lei-do-lobby">Fontes: Diário da República (Lei n.º 5-A/2026 e Lei n.º 37-A/2026) e Assembleia da República.</vp-fin-next>
    </div>
  `,
  styles: `
    :host { display: block; }
    /* The calendar: a date, a dot on the rule, the step; past steps faded, the next one in green. */
    .cal { list-style: none; margin: 0; padding: 0; display: grid; }
    .step { position: relative; display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 0 22px; padding: 0 0 16px; }
    .step::before { content: ''; position: absolute; left: 114px; top: 8px; bottom: -8px; width: 2px; background: var(--line); }
    .step:last-child::before { display: none; }
    .step::after { content: ''; position: absolute; left: 109px; top: 4px; width: 12px; height: 12px; border-radius: 50%; background: var(--surface); outline: 2px solid var(--line-strong); outline-offset: -2px; }
    .step.done::after { background: var(--rest); outline-color: var(--rest); }
    .step.done::before { background: var(--rest); }
    .step.next::after { background: var(--green); outline-color: var(--green); box-shadow: 0 0 0 4px var(--green-soft); }
    time { font-size: 14px; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
    .step.next time { color: var(--green); }
    .step-body { display: grid; gap: 2px; padding-left: 10px; }
    .step-body p { margin: 0; font-size: 15.5px; line-height: 1.45; color: var(--ink); max-width: 64ch; }
    .step.done .step-body p { color: var(--muted); }
    .law { font-size: 12.5px; color: var(--muted); }
    .law a { font-weight: 600; }
    .soon { margin-left: 8px; padding: 1px 7px; border-radius: 4px; background: var(--green); color: #fff; font-weight: 600; }
    .lists { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); }
    .lists > li { display: grid; gap: 6px; align-content: start; padding: 14px 16px; border-radius: var(--radius); background: var(--band); }
    .l-top { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 10px; }
    .l-k { font-size: 18px; font-weight: 600; color: var(--ink); }
    .l-state { font-size: 12.5px; padding: 1px 7px; border-radius: 4px; background: var(--surface); color: var(--muted); font-weight: 600; }
    .l-state.live { color: #fff; background: var(--green); }
    .l-what { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink); }
    .l-who { margin: 0; font-size: 14px; line-height: 1.45; color: var(--muted); }
    .tags { margin: 0; display: flex; flex-wrap: wrap; gap: 4px; }
    .tags span { padding: 1px 7px; border-radius: 4px; background: var(--surface); font-size: 12.5px; color: var(--ink); }
    .l-go { justify-self: start; margin-top: 4px; font-weight: 600; font-size: 14px; }
    .l-checked { margin: 0; font-size: 12.5px; color: var(--muted); }
    .watch { margin: 0; padding: 12px 14px; max-width: 72ch; border-radius: var(--radius); background: var(--band); font-size: 15px; line-height: 1.5; color: var(--ink); }
    .watch.new { background: var(--green-soft); }
    .watch.err { color: var(--muted); }
    .facts { margin: 0; padding-left: 18px; display: grid; gap: 6px; max-width: 72ch; font-size: 15px; line-height: 1.5; color: var(--ink); }
    .fold summary { cursor: pointer; font-weight: 600; color: var(--green); }
    .fold[open] summary { margin-bottom: 8px; }
    .checked-all { display: none; }
    @media (max-width: 560px) {
      .step { grid-template-columns: minmax(0, 1fr); padding-left: 26px; }
      .step::before { left: 5px; }
      .step::after { left: 0; }
      .step-body { padding-left: 0; }
      /* The three lists: rows between hairlines, one check date for all, the state as plain words, no field chips. */
      .checked-all { display: block; margin: -4px 0 0; font-size: 13px; color: var(--muted); }
      .lists { gap: 0; margin-inline: -16px; }
      .lists > li:last-child { border-bottom: 0; }
      /* The two folds meet the lists and each other on one hairline, as a settings list. */
      .lists + .fold { margin-top: -12px; }
      details.prep { margin-top: -29px; }
      .lists > li { gap: 4px; padding: 16px; border-radius: 0; background: none; border-bottom: 1px solid var(--line); }
      .l-k { font-size: 17px; }
      .l-state { padding: 0; background: none; font-weight: 400; font-size: 13px; }
      .l-state.live { padding: 0; background: none; color: var(--green); font-weight: 600; }
      .l-checked, .lists .tags { display: none; }
      .l-what { font-size: 14.5px; }
      .l-go { display: inline-flex; align-items: center; min-height: 44px; margin: 0; }
      .fold .fold-body vp-src { justify-self: start; }
      .watch { padding: 0; background: none; font-size: 14.5px; }
      .facts { font-size: 14.5px; }
    }
  `
})
export class LobbyLawPageComponent {
  protected readonly file = toSignal(inject(InfluenceService).optional$);
  readonly steps = LAW_STEPS;
  readonly lists = LAW_LISTS;
  readonly ptDate = ptDate;
  readonly today = todayIso();
  readonly next = nextStep(this.today);
  readonly days = this.next ? daysBetween(this.today, this.next.date) : 0;
  lawUrl(law: keyof typeof LAW_URLS): string | null { return LAW_URLS[law]; }
  readonly phone = phoneSignal();
  /** Some list still waits for its file: only then is a "Verificado a" worth saying. */
  readonly unpublished = LAW_LISTS.some(l => !l.published);

  /** The automatic watch on Parliament's open-data catalogue (tools/lib/law-outcome.mjs CATALOGUE_RULE), from the last update. */
  readonly watch = computed(() => {
    const c = this.file()?.catalogue;
    if (!c) return null;
    const d = new Date(c.checkedAt);
    const when = `${ptDate(c.checkedAt.slice(0, 10))}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return { when, pages: c.pages?.length ?? 0, unknown: c.unknown ?? [], error: c.error ?? null };
  });
  readonly watchItems = computed((): ReceiptItem[] => {
    const f = this.file(), w = this.watch();
    return f && w && !w.error ? [
      { label: 'Conjuntos de dados no catálogo do Parlamento', value: String(w.pages), src: f.src.catalogue },
      { label: 'Conjuntos novos, ainda por ler', value: w.unknown.length ? w.unknown.join(', ') : 'nenhum', src: f.src.catalogue }
    ] : [];
  });

  readonly counts = computed((): FinCount[] => {
    const f = this.file();
    const since = f ? f.audiencias.filter(a => a.date && a.date >= IN_FORCE).length : null;
    return [
      ...(this.next ? [{ n: nf(this.days), label: `dias até ${ptDate(this.next.date)}`, info: this.next.what }] : []),
      { n: `${LAW_LISTS.filter(l => l.published).length} de ${LAW_LISTS.length}`, label: 'listas em dados abertos', info: 'Reuniões, registo RTRI e pegada legislativa. Cada uma entra aqui quando for publicada em ficheiro aberto.' },
      ...(since !== null ? [{ n: nf(since), label: 'audiências desde 27-07-2026', info: 'As audiências que as comissões do Parlamento registaram desde a entrada em vigor da lei (27-07-2026), no ficheiro Atividades. Estão em Audições, separador Audiências.' }] : [])
    ];
  });

  private readonly title = pageTitle(
    () => 'Lei do lobby',
    () => 'O que muda com a lei do lobby (Lei n.º 5-A/2026 e Lei n.º 37-A/2026): o calendário até 2028, o registo de lobistas RTRI, as reuniões publicadas e a pegada legislativa.'
  );
}
