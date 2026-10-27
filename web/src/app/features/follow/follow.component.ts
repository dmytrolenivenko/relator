import { Component, computed, effect, inject, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin, of, switchMap } from 'rxjs';
import { DerivedService } from '../../core/derived.service';
import { FollowService } from '../../core/follow.service';
import { Entity } from '../../core/models/derived.models';
import { pageTitle } from '../../core/page-title';
import { baseId, eurN, ptDate } from '../barometro/barometro.util';
import { eurS } from '../financas/fin-format';
import { FlowComponent, FlowLink, FlowNode } from '../../shared/viz/flow.component';
import { MonthItem, MonthStackComponent } from '../../shared/viz/month-stack.component';

interface NewContract {
  id: string;
  euros: number;
  published: string;
  /** "como comprador" / "como adjudicatário". */
  side: string;
  /** The other side's name when it has a page; null prints "entidade sem página". */
  counterpart: { nif: string; name: string } | null;
  url: string;
}

interface Followed {
  nif: string;
  name: string;
  /** The page's own name, when the entity has a page. */
  page: boolean;
  news: NewContract[];
}

/**
 * Seguir: what is new for the companies and bodies this browser follows. The list lives in localStorage (FollowService) and is
 * read here only; nothing is sent anywhere. "Novo" = published after the day of the last visit, computed in the browser from
 * the monthly files. The last-visit time is read first, shown, and only then moved to now.
 */
@Component({
  selector: 'vp-follow',
  standalone: true,
  imports: [RouterLink, FlowComponent, MonthStackComponent],
  template: `
    <header class="head">
      <h1>Seguir</h1>
      <p class="lede">Empresas e organismos que escolheu seguir neste navegador, e os contratos novos desde a sua última visita.</p>
    </header>

    @if (follow.follows().length === 0) {
      <section class="empty">
        <p>Ainda não segue ninguém. Para seguir uma empresa ou um organismo, abra a sua página (a partir de <a routerLink="/procurar">Procurar</a>) e clique em «Seguir».</p>
        <!-- Phones: the way out as a real button. -->
        <a class="cta" routerLink="/entidades">Encontrar uma empresa ou organismo</a>
        <p class="hint">Nada é guardado no seu navegador até clicar em «Seguir». A lista fica só neste navegador e nunca é enviada.</p>
      </section>
    } @else if (rows()) {
      @let list = rows()!;
      <p class="hint">Dados publicados em {{ ptDate(day()) }}; a lista atualiza-se uma vez por mês. Os contratos aparecem no Portal BASE com atraso. A lista fica só neste navegador e nunca é enviada.</p>
      @if (!seenDay) { <p class="hint">Sem novidades desde que começou a seguir.</p> }
      <!-- What the ones you follow have at stake: when their contracts end, and with whom the money moves. -->
      @if (endings().length) {
        <section class="vis" aria-labelledby="h-end">
          <h2 id="h-end">Quando terminam os seus contratos <span class="n">os próximos de cada um</span></h2>
          <vp-month-stack [months]="endings()" label="Contratos a terminar de quem segue, mês a mês" />
        </section>
      }
      @if (fan().links.length) {
        <section class="vis" aria-labelledby="h-fan">
          <h2 id="h-fan">Com quem negoceiam <span class="n">por valor, 2025 e 2026</span></h2>
          <vp-flow [left]="fan().left" [right]="fan().right" [links]="fan().links" leftCaption="Quem segue" rightCaption="Com quem negoceiam" [height]="fan().h" label="Quem segue e as entidades com que mais negoceia" />
        </section>
      }
      <ul class="follows">
        @for (f of list; track f.nif) {
          <li class="card">
            <div class="top">
              @if (f.page) { <a class="name" [routerLink]="['/entidade', f.nif]">{{ f.name }}</a> } @else { <span class="name">{{ f.name }}</span> }
              <button type="button" class="stop" (click)="follow.toggle(f.nif, f.name)">Deixar de seguir</button>
            </div>
            @if (f.news.length) {
              <h2>Novos desde a última visita <span class="n">({{ f.news.length }})</span></h2>
              <ul class="news">
                @for (c of f.news; track c.id) {
                  <li>
                    <span class="num">{{ eur(c.euros) }}</span>
                    <span>publicado em {{ ptDate(c.published) }}, {{ c.side }}</span>
                    <span>
                      @if (c.counterpart) { com <a [routerLink]="['/entidade', c.counterpart.nif]">{{ c.counterpart.name }}</a> } @else { com entidade sem página }
                    </span>
                    <a [href]="c.url" target="_blank" rel="noopener">Ver no Portal BASE</a>
                  </li>
                }
              </ul>
            } @else {
              <p class="hint">Sem novidades desde a última visita.</p>
            }
          </li>
        }
      </ul>
    } @else {
      <p class="loading" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
    .head { display: grid; gap: 10px; padding-top: 8px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; line-height: 1.05; letter-spacing: -.02em; }
    .lede { margin: 0; font-size: 17px; line-height: 1.5; color: var(--muted); max-width: 64ch; }
    .hint { margin: 0; font-size: 14px; color: var(--muted); max-width: 70ch; }
    .loading { margin: 0; color: var(--muted); }
    .empty { display: grid; gap: 10px; }
    .empty p { margin: 0; max-width: 64ch; }
    .empty .cta { display: none; }
    @media (max-width: 560px) {
      .head h1 { font-size: 28px; }
      .empty { gap: 14px; padding: 20px 16px; border-radius: var(--radius); background: var(--band); }
      .empty .cta { display: flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 16px; border-radius: var(--radius);
        background: var(--green); color: #fff; font-weight: 600; text-decoration: none; }
    }
    .follows, .news { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .card { display: grid; gap: 10px; padding: 14px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); min-width: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
    .name { font-size: 18px; font-weight: 600; overflow-wrap: anywhere; }
    a.name { color: var(--ink); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    a.name:hover { color: var(--green); text-decoration-color: var(--green); }
    .stop { min-height: 36px; padding: 0 12px; font: 600 13px var(--sans); color: var(--green); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; cursor: pointer; }
    .stop:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    h2 { margin: 0; font-size: 15px; font-weight: 600; }
    h2 .n { font-weight: 400; color: var(--muted); }
    .vis { display: grid; gap: 10px; min-width: 0; }
    .vis h2 { font-size: 20px; }
    .news { gap: 0; border-top: 1px solid var(--line); }
    .news li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; padding: 10px 0; border-bottom: 1px solid var(--line); font-size: 14px; min-width: 0; overflow-wrap: anywhere; }
    .num { font-weight: 600; }
    a:focus-visible, .stop:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 3px; }
  `
})
export class FollowComponent {
  private readonly derived = inject(DerivedService);
  readonly follow = inject(FollowService);
  readonly eur = eurN;
  readonly ptDate = ptDate;

  private readonly title = pageTitle(() => 'Seguir');

  /** The day of the previous visit, read before anything on this page can move it. Empty = nothing is "new". */
  readonly seenDay = this.follow.seen().slice(0, 10);

  private readonly pages = toSignal(this.derived.entityIndex$);
  private readonly index = toSignal(this.derived.index$);

  /** One entity per follow (null = no page), undefined while loading. */
  private readonly entities = toSignal(toObservable(computed(() => this.follow.follows())).pipe(
    switchMap(list => list.length ? forkJoin(list.map(f => this.derived.entity$(f.nif))) : of([] as (Entity | null)[]))
  ));

  /** The oldest publication day among the files behind the followed pages (R18). */
  readonly day = computed(() => {
    const dates = this.index()?.sourceDates ?? {};
    const ids = new Set((this.entities() ?? []).flatMap(e => e?.sources ?? []).map(baseId));
    const days = [...ids].map(i => dates[i]).filter((d): d is string => !!d).sort();
    return days[0] ?? this.index()?.asOf ?? null;
  });

  readonly rows = computed((): Followed[] | null => {
    const ents = this.entities(), pages = this.pages(), list = this.follow.follows();
    if (!ents || pages === undefined || ents.length !== list.length) return null;
    const names = new Map(pages ?? []);
    return list.map((f, i) => {
      const e = ents[i];
      const news: NewContract[] = [];
      if (e && this.seenDay) {
        for (const [side, view] of [['como comprador', e.buyer], ['como adjudicatário', e.supplier]] as const) {
          for (const r of view?.recent ?? []) {
            if (r.published <= this.seenDay) continue;
            const name = names.get(r.counterpartNif);
            news.push({
              id: r.id, euros: r.euros, published: r.published, side,
              counterpart: name ? { nif: r.counterpartNif, name } : null,
              url: `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${r.id}`
            });
          }
        }
        news.sort((a, b) => a.published < b.published ? 1 : a.published > b.published ? -1 : Number(a.id) - Number(b.id));
      }
      return { nif: f.nif, name: e?.name ?? f.name, page: !!e, news };
    });
  });

  /** When the contracts of the followed pages end (the next few of each), by month and way of awarding. */
  readonly endings = computed((): MonthItem[] => {
    const by = new Map<string, number[]>();
    for (const e of this.entities() ?? []) for (const v of [e?.buyer, e?.supplier]) for (const r of v?.ending?.rows ?? []) {
      const m = r.end.slice(0, 7), a = by.get(m) ?? [0, 0, 0, 0];
      a[r.kind] += r.euros; by.set(m, a);
    }
    const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    return [...by].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => ({ key: k, label: `${MON[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`, values: v, text: eurS(v.reduce((t, x) => t + x, 0)) }));
  });
  /** The followed on the left, their biggest counterparts on the right; plain ribbons, by amount only. */
  readonly fan = computed((): { left: FlowNode[]; right: FlowNode[]; links: FlowLink[]; h: number } => {
    const ents = (this.entities() ?? []).filter((e): e is Entity => !!e);
    const right = new Map<string, FlowNode>(), links: FlowLink[] = [], left: FlowNode[] = [];
    for (const e of ents) {
      const v = [e.buyer, e.supplier].filter(x => !!x).sort((a, b) => (b!.counterparts[0]?.euros ?? 0) - (a!.counterparts[0]?.euros ?? 0))[0];
      const cs = (v?.counterparts ?? []).filter(c => !c.removed && c.nif && c.euros > 0).slice(0, 3);
      const total = cs.reduce((t, c) => t + c.euros, 0);
      if (!total) continue;
      left.push({ key: e.nif, label: e.name, value: total, text: eurS(total) });
      for (const c of cs) {
        const n = right.get(c.nif!) ?? { key: c.nif!, label: c.name ?? '', value: 0, text: '' };
        n.value += c.euros; n.text = eurS(n.value); right.set(c.nif!, n);
        links.push({ l: e.nif, r: c.nif!, value: c.euros, tone: 0 });
      }
    }
    return { left, right: [...right.values()].sort((a, b) => b.value - a.value), links, h: Math.min(520, 120 + 36 * Math.max(left.length * 3, right.size)) };
  });

  private marked = false;
  /** Moves the last visit to now, once per visit, after the list above has been drawn with the old value. */
  private readonly mark = effect(() => {
    if (!this.rows() || this.marked) return;
    this.marked = true;
    untracked(() => setTimeout(() => this.follow.markSeen(), 0));
  });
}
