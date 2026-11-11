import { Component, DestroyRef, ElementRef, ViewEncapsulation, computed, effect, inject, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { DeputiesService } from '../../core/deputies.service';
import { ResumosService } from '../../core/resumos.service';
import { GlossaryService } from '../../core/glossary/glossary.service';
import { PartiesService } from '../../core/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { AnalyticsService } from '../../core/analytics.service';
import { RegistoService } from '../../core/registo.service';
import { VotesService } from '../../core/votes.service';
import { PrimeiraVezService } from '../../core/primeira-vez.service';
import { readPrimeira } from './primeira';
import { buildVotaTuData } from './vota-tu-data';
import { mountVotaTu } from './vota-tu-engine';
import { VotaTuLobbyService } from './vota-tu-lobby.service';

/**
 * "Vota tu": a hub and three games (Funil, Cartas, Às cegas) on the site's own first-reading law votes.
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
  styleUrl: './vota-tu.component.css',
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
  private readonly analytics = inject(AnalyticsService);
  private readonly registo = inject(RegistoService);
  private readonly resumos = inject(ResumosService);
  private readonly deputies = inject(DeputiesService);
  private readonly primeiraVez = inject(PrimeiraVezService);

  constructor() {
    // The header's "Vota tu!" button: back to the hub, even mid-game.
    effect(() => { this.lobby.requests(); untracked(() => this.widget?.home()); });
    effect(() => {
      const votes = this.votes(), parties = this.parties(), el = this.screen();
      if (!votes || !parties || this.widget) return;
      untracked(() => {
        const gloss = () => this.glossary.lookup('Votação na Generalidade')?.definition ?? null;
        this.widget = mountVotaTu(el.nativeElement, buildVotaTuData(votes, parties, gloss, iniId => firstValueFrom(this.resumos.optional$).then(f => f?.items[iniId] ?? null),
          () => firstValueFrom(this.deputies.file$).then(f => f.deputies.filter(x => x.status.value?.startsWith('Efetivo')).map(x => ({ id: x.id, name: x.name.value, party: x.party.value ?? '', district: x.district.value ?? '' }))),
          () => firstValueFrom(this.primeiraVez.optional$).then(readPrimeira)), g => this.analytics.event('game', { g }), { record: (items, via) => this.registo.recordMany(items, via) });
        // ?jogo=funil|cartas|cegas (the home page's game card) opens that game instead of the hub.
        // ?tema=&sub= (or an old ?tema=<committee>, ?comissao=<code>) opens the Funil with that theme chosen (docs/design.md §6.6).
        const q = this.route.snapshot.queryParamMap, jogo = q.get('jogo');
        if ((q.get('tema') || q.get('comissao')) && this.widget.theme(q.get('tema'), q.get('sub'), q.get('comissao'))) return;
        if (jogo) this.widget.open(jogo);
        this.widget.ready();
      });
    });
    inject(DestroyRef).onDestroy(() => this.widget?.destroy());
  }
}
