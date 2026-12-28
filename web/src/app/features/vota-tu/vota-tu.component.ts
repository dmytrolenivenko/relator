import { Component, DestroyRef, ElementRef, ViewEncapsulation, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { DeputiesService } from '../../core/data/deputies.service';
import { ResumosService } from '../../core/data/resumos.service';
import { GlossaryService } from '../../core/glossary/glossary.service';
import { PartiesService } from '../../core/data/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { AnalyticsService } from '../../core/site/analytics.service';
import { RegistoService } from '../../core/reader/registo.service';
import { FollowService } from '../../core/reader/follow.service';
import { VotesService } from '../../core/data/votes.service';
import { PrimeiraVezService } from '../../core/data/primeira-vez.service';
import { readPrimeira } from './primeira';
import { buildVotaTuData, withPackage } from './vota-tu-data';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { isPlayable } from './plain-title';
import { CandidaturasService } from '../../core/data/candidaturas.service';
import { PerguntasService } from '../../core/data/perguntas.service';
import { mountVotaTu } from './vota-tu-engine';
import { VotaTuLobbyService } from './vota-tu-lobby.service';

/**
 * "Vota tu": three doors (Decidir = the journey «O teu percurso», Perceber, Jogar) and the games behind them, on the site's own first-reading law votes.
 * The games run as one self-contained widget (vota-tu-engine.ts) inside #screen; this component only feeds it the files.
 * Styles are global but scoped under .vt, because the widget's HTML is not part of an Angular template.
 */
@Component({
  selector: 'vp-vota-tu',
  standalone: true,
  imports: [CheckedTagComponent],
  template: `
    <vp-checked [files]="checkedFiles()" />
    <section class="vt-page">
      <div #screen class="vt" aria-live="polite"><p class="vt-loading" data-loading>A carregar…</p></div>
    </section>`,
  styleUrls: ['./vota-tu.component.css', './vota-tu-entry.css'],
  encapsulation: ViewEncapsulation.None
})
export class VotaTuComponent {
  private readonly votes = toSignal(inject(VotesService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);
  private readonly glossary = inject(GlossaryService);
  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  readonly checkedFiles = computed(() => [this.votes(), this.parties()]);
  private widget: ReturnType<typeof mountVotaTu> | null = null;
  private readonly lobby = inject(VotaTuLobbyService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  private readonly registo = inject(RegistoService);
  /** «Seguir estes partidos» on a result: this browser's follow list (FollowService), nothing sent. */
  private readonly follows = inject(FollowService);
  private readonly resumos = inject(ResumosService);
  /** The summaries (resumos.json, which the games read anyway): undefined while loading, null when the file is not there. The deck is cut by them (isPlayable). */
  private readonly summaries = toSignal(inject(ResumosService).optional$);
  private readonly explicacoes = inject(ExplicacoesService);
  /** id → simple title of every law with an AI package (ia/titulos.json, ~100 KB): undefined while loading, {} when missing. A law with a package is playable. */
  private readonly packageTitles = toSignal(this.explicacoes.titles$);
  /** id → card text of every law with a package (ia/cartas.json): undefined while loading, {} when missing. The first card waits for it. */
  private readonly packageCards = toSignal(this.explicacoes.cards$);
  /** The ballot lists of the last election (candidaturas.json): undefined while loading, null when the file is not there. */
  private readonly candidaturas = toSignal(inject(CandidaturasService).optional$);
  private readonly deputies = inject(DeputiesService);
  private readonly primeiraVez = inject(PrimeiraVezService);
  private readonly perguntas = inject(PerguntasService);

  constructor() {
    // The header's "Vota tu!" link while this page is open: back to the three doors, even mid-game (everything keeps its state).
    effect(() => { this.lobby.requests(); untracked(() => this.widget?.home()); });
    // A game picked in the header's Vota tu panel while this page is open (?jogo= is read only once, when the page opens).
    effect(() => { const g = this.lobby.game(); if (g) untracked(() => this.widget?.open(g.id)); });
    effect(() => {
      const votes = this.votes(), parties = this.parties(), sums = this.summaries(), cf = this.candidaturas(), titles = this.packageTitles(), cards = this.packageCards(), el = this.screen();
      if (!votes || !parties || sums === undefined || cf === undefined || titles === undefined || cards === undefined || this.widget) return;
      untracked(() => {
        const partyList = parties.parties.map(p => ({ code: p.code, name: p.name.value }));
        const gloss = () => this.glossary.lookup('Votação na Generalidade')?.definition ?? null;
        // A card's text: the summary entry with the law's AI package over it (withPackage). A missing package shard is no package, never an error.
        // Panel r15 (three testers: proposals and red lines on the official title, «A carregar o resumo…» for good): the package waits at most
        // PACKAGE_WAIT; past that the card leads with the summary alone, never with nothing.
        const PACKAGE_WAIT = 1500;
        const text = (iniId: string) => Promise.all([
          firstValueFrom(this.resumos.optional$).then(f => f?.items[iniId] ?? null),
          Promise.race([
            firstValueFrom(this.explicacoes.for$(iniId)).then(f => f?.items[iniId] ?? null, () => null),
            new Promise<null>(ok => setTimeout(() => ok(null), PACKAGE_WAIT))
          ])
        ]).then(([r, p]) => withPackage(r, p));
        // What a card leads with from its first frame: the summary entry with the package's card text and simple title over it (both in memory).
        const quick = (iniId: string) => { const r = sums?.items[iniId]; return r ? { ...r, cardText: cards[iniId] ?? r.cardText, plainTitle: titles[iniId] ?? r.plainTitle } : null; }, simple = (iniId: string) => titles[iniId] ?? sums?.items[iniId]?.plainTitle ?? null;
        this.widget = mountVotaTu(el.nativeElement, Object.assign(buildVotaTuData(votes, parties, gloss, text,
          () => firstValueFrom(this.deputies.file$).then(f => f.deputies.filter(x => x.status.value?.startsWith('Efetivo')).map(x => ({ id: x.id, name: x.name.value, party: x.party.value ?? '', district: x.district.value ?? '' }))),
          () => firstValueFrom(this.primeiraVez.optional$).then(readPrimeira), sums ? law => isPlayable(law, sums.items[law.iniId], partyList, titles[law.iniId]) : null, cf?.candidaturas ?? [], () => firstValueFrom(this.perguntas.optional$)), { quick, simple }), g => this.analytics.event('game', { g }), { record: (items, via) => this.registo.recordMany(items, via) },
          { has: g => this.follows.has('partido', g), follow: gs => this.follows.addAll(gs.map(g => ({ kind: 'partido' as const, ref: g.code, name: g.name }))), unfollow: gs => { for (const g of gs) if (this.follows.has('partido', g)) this.follows.flip('partido', g, g); } });
        // ?jogo=percurso|funil|cartas|cegas|primeira|quem (opens Às cegas)|duo|claras|mini (the home page's links, /vota-tu/percurso) opens that door instead of the three doors.
        // ?tema=&sub= (or an old ?tema=<committee>, ?comissao=<code>) opens the Funil with that theme chosen (docs/design.md §6.6).
        const q = this.route.snapshot.queryParamMap, jogo = q.get('jogo') ?? (this.route.snapshot.data['jogo'] as string | undefined) ?? null;
        if ((q.get('tema') || q.get('comissao')) && this.widget.theme(q.get('tema'), q.get('sub'), q.get('comissao'))) return;
        if (jogo) this.widget.open(jogo);
      });
    });
    // The games' links to the rest of the site (`a[data-in]`, e.g. the end screen's «Página do CH»): in-app navigation, no page reload.
    // A modified click (new tab) and any other link keep the browser's own behaviour.
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const inApp = (e: MouseEvent): void => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-in]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); void this.router.navigateByUrl(a.getAttribute('href') ?? '/');
    };
    host.addEventListener('click', inApp);
    inject(DestroyRef).onDestroy(() => { host.removeEventListener('click', inApp); this.widget?.destroy(); });
  }
}
