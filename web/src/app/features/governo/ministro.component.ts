import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { GovernoService } from '../../core/data/governo.service';
import { InfluenceService } from '../../core/data/influence.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { L3Fact, L3FactsComponent } from '../../shared/l3/l3-facts.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { hearingRow } from '../influencia/hearing-row';
import { ptDate } from '../votes/vote-receipts';

/**
 * One minister on their own page (/ministro/:slug, 03-12-2026), the deputy page's job for the Government, built from the L3 parts
 * (docs/design.md §7.9): the trail back to Governo, the name and post, four facts, then the deputies' questions to the post, the
 * minister's committee hearings (the Audições list's own rows), who they are (the Government's own biography) and who held the
 * post before, and «Ligado a». Reads governo.json; influencia.json only to draw the hearings as rows.
 */
@Component({
  selector: 'vp-ministro',
  standalone: true,
  imports: [RouterLink, CheckedTagComponent, ListRowComponent, L3HeadComponent, L3FactsComponent, L3PageComponent, L3RelatedComponent],
  template: `
    @if (file(); as f) {
      @if (m(); as m) {
        <vp-l3-page>
          <ng-container top>
            <vp-l3-head [trail]="{ label: 'Governo', link: '/governo' }" [kind]="m.post" [meta]="[f.government.name, 'desde ' + date(m.since)]"
              [title]="m.name" [out]="[{ label: 'Portal do Governo', href: m.page }]" [path]="'ministro/' + m.slug" [src]="headItems()" srcTitle="Dados do ministro" />
            <vp-l3-facts [facts]="facts()" />
          </ng-container>

          <section aria-labelledby="m-q">
            <div class="section-head"><h2 id="m-q">Perguntas dos deputados</h2></div>
            @if (m.answers; as a) {
              <div class="bar" role="img" [attr.aria-label]="a.answered + ' respondidas e ' + a.open + ' sem resposta, de ' + a.due">
                <i class="ok" [style.flex-grow]="a.answered"></i><i class="open" [style.flex-grow]="a.open"></i>
              </div>
              <p class="key"><span><i class="ok"></i>Respondidas <b>{{ a.answered }}</b></span><span><i class="open"></i>Sem resposta <b>{{ a.open }}</b></span></p>
              <p class="txt">Os deputados enviaram {{ a.due }} perguntas e requerimentos a este ministério cujo prazo de resposta já terminou. Conta como respondida a que tem resposta no ficheiro, mesmo depois do prazo.
                @if (a.median != null) { Metade das respostas chegou em {{ a.median }} dias ou menos, desde o envio. }
                @else { O ficheiro separa as perguntas «ao Ministro» e «à Ministra» desta área, por isso não há um só tempo de resposta. }
                @if (m.before.length) { Os números são do cargo, com {{ m.before.length === 1 ? 'os dois titulares' : 'todos os titulares' }} desde {{ date(f.government.since) }}. }
                <a routerLink="/deputados" fragment="respostas">Todos os destinatários ›</a></p>
            } @else {
              <p class="txt">Nenhuma pergunta dos deputados a este ministério com o prazo de resposta terminado.</p>
            }
          </section>

          <section aria-labelledby="m-h">
            <div class="section-head"><h2 id="m-h">Audições no Parlamento <small>{{ m.hearings.n }}</small></h2></div>
            @if (hearingRows().length) {
              <div class="ltab">
                <ol class="lrows">
                  @for (r of hearingRows(); track r.key) { <li><vp-list-row [row]="r" [open]="opened() === r.key" (toggle)="opened.set(opened() === r.key ? null : r.key)" /></li> }
                </ol>
              </div>
              @if (m.hearings.n > hearingRows().length) { <a class="more" routerLink="/audicoes" [queryParams]="{ q: m.post }">Ver as {{ m.hearings.n }} audições ›</a> }
            } @else if (!m.hearings.n) {
              <p class="txt">Nenhuma audição em comissão com o ministro ou a ministra desta área no ficheiro do Parlamento.</p>
            } @else {
              <p class="txt" data-loading>A carregar…</p>
            }
          </section>

          @if (m.bio.length) {
            <section aria-labelledby="m-bio">
              <div class="section-head"><h2 id="m-bio">Quem é <small>texto do Portal do Governo</small></h2></div>
              @for (p of m.bio; track $index) { <p class="txt">{{ p }}</p> }
              <p class="src-line">Texto do <a [href]="m.page" target="_blank" rel="noopener">Portal do Governo ↗</a>, sem alterações.</p>
            </section>
          }

          @if (m.before.length) {
            <section aria-labelledby="m-before">
              <div class="section-head"><h2 id="m-before">Antes, neste ministério</h2></div>
              <ul class="before">
                @for (b of m.before; track b.name) { <li><b>{{ b.name }}</b> <span>{{ date(b.since) }} a {{ date(b.until) }}</span></li> }
              </ul>
            </section>
          }

          <vp-l3-related [links]="related()" />
          <vp-checked [files]="[f]" />
        </vp-l3-page>
      } @else {
        <h1>Ministério não encontrado</h1>
        <p class="txt">Não há nenhum ministério com este endereço no Governo em funções. <a routerLink="/governo">Ver o Governo</a></p>
      }
    } @else {
      <p class="txt" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    h1 { margin: 0; font-size: clamp(28px, 4.6vw, 42px); line-height: 1.1; }
    .txt { margin: 10px 0 0; font-size: 15.5px; line-height: 1.55; max-width: 75ch; }
    .src-line { margin: 10px 0 0; font-size: 13px; color: var(--muted); }
    /* Answered vs open: the result colours (answered = done, green; open = the warn tone), named in the key under it. */
    .bar { display: flex; height: 10px; margin-top: 14px; border-radius: 5px; overflow: hidden; background: var(--band); max-width: 560px; }
    .bar i { display: block; } .bar .ok, .key .ok { background: var(--green); } .bar .open, .key .open { background: var(--warn); }
    .key { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 8px 0 0; font-size: 13.5px; color: var(--muted); }
    .key span { display: inline-flex; align-items: center; gap: 6px; } .key i { width: 10px; height: 10px; border-radius: 2px; display: inline-block; }
    .key b { color: var(--ink); }
    .ltab { margin-top: 10px; }
    .more { margin-top: 12px; }
    .before { list-style: none; margin: 10px 0 0; padding: 0; border-top: 1px solid var(--line); }
    .before li { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 9px 0; border-bottom: 1px solid var(--line); }
    .before span { color: var(--muted); }
  `
})
export class MinistroComponent {
  /** Route param (withComponentInputBinding): the ministry's slug on portugal.gov.pt («saude»). */
  readonly slug = input.required<string>();

  readonly file = toSignal(inject(GovernoService).file$);
  private readonly influence = toSignal(inject(InfluenceService).optional$);
  readonly m = computed(() => this.file()?.ministries.find(x => x.slug === this.slug()) ?? null);
  readonly date = (iso: string | null | undefined) => iso ? ptDate(iso) : '—';

  readonly facts = computed((): L3Fact[] => {
    const m = this.m();
    if (!m) return [];
    const a = m.answers;
    return [
      { label: 'No cargo desde', value: this.date(m.since), sub: m.before.length ? `antes: ${m.before.at(-1)!.name}` : null, text: true },
      a ? { label: 'Perguntas respondidas', value: `${a.answered} de ${a.due}`, sub: a.due ? `${Math.round(100 * a.answered / a.due)}%` : null, text: true }
        : { label: 'Perguntas respondidas', value: '—', sub: 'nenhuma com prazo terminado', text: true },
      { label: 'Sem resposta', value: a ? String(a.open) : '—', sub: 'com o prazo terminado' },
      { label: 'Audições em comissão', value: String(m.hearings.n), sub: 'nesta legislatura' }
    ];
  });

  /** The newest hearings, as rows of the Audições list (their page, who was heard, the committee). */
  readonly hearingRows = computed(() => {
    const f = this.influence(), m = this.m();
    if (!f || !m) return [];
    const byId = new Map(f.audicoes.map(h => [h.id, h]));
    // Titled by their subject, not by who was heard: on this page every row would read «Ministra da Saúde e mais 2» (testers 03-12-2026).
    return m.hearings.last.map(h => byId.get(h.id)).filter(h => !!h).map(h => {
      const r = hearingRow(h!, 'audicao', f.committees, f.initiatives);
      return { ...r, title: h!.subject || r.title, more: 0, sub: null };
    });
  });
  readonly opened = signal<string | null>(null);

  readonly headItems = computed<ReceiptItem[]>(() => {
    const f = this.file(), m = this.m();
    if (!f || !m) return [];
    const out: ReceiptItem[] = [{ label: m.post, value: `${m.name}, desde ${this.date(m.since)}`, src: m.src }];
    if (m.answers) out.push({ label: 'Perguntas respondidas', value: `${m.answers.answered} de ${m.answers.due}`, src: f.src.answers });
    out.push({ label: 'Audições em comissão', value: String(m.hearings.n), src: f.src.hearings });
    return out;
  });

  readonly related = computed((): L3Link[] => {
    const m = this.m();
    if (!m) return [];
    return [
      { kicker: 'Finanças', title: 'Contratos deste ministério', sub: 'Quanto contratou, a quem e quanto sem concurso', link: '/contratos', query: { lista: 'ministerios', q: m.area } },
      { kicker: 'Parlamento', title: 'O Governo', sub: 'Todos os ministérios, lado a lado', link: '/governo' },
      { kicker: 'Deputados', title: 'Respostas às perguntas', sub: 'Todos os destinatários, pelo mesmo critério', link: '/deputados' }
    ];
  });

  private readonly title = pageTitle(
    () => this.file() ? (this.m() ? `${this.m()!.name}, ${this.m()!.post}` : 'Ministério não encontrado') : null,
    () => { const m = this.m(); return m ? `${m.name}, ${m.post} desde ${this.date(m.since)}: as perguntas dos deputados, as audições no Parlamento e quem teve o cargo antes.` : null; }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.m());
}
