import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ActivityService } from '../../core/activity.service';
import { noIndex, pageTitle } from '../../core/page-title';
import { initiativeDescription, initiativeName } from '../../core/seo-text';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { VotesService } from '../../core/votes.service';
import { authorText } from '../party/initiative-authors';
import { InitiativeCardComponent } from './initiative-card.component';
import { LawFootprintComponent } from '../influencia/law-footprint.component';
import { JointComponent } from './joint.component';
import { PercursoComponent } from './percurso.component';
import { ResumoComponent } from './resumo.component';

/** One initiative on its own page, so it can be linked, shared and found: the same row as on /iniciativas, in full. As /votacao/:id. */
@Component({
  selector: 'vp-initiative',
  standalone: true,
  imports: [RouterLink, CheckedTagComponent, InitiativeCardComponent, JointComponent, LawFootprintComponent, PercursoComponent, ResumoComponent],
  template: `
    @if (file(); as f) {
      @if (item(); as i) {
        <!-- With its route: every vote, the first-reading one too, sits in the route at its phase. Without (older data): the vote under the card. -->
        <vp-initiative-card [item]="i" [src]="f.src.all" [vote]="i.stage ? null : vote()" [parties]="parties()" [theme]="theme()" [linkTitle]="false" />
        <!-- E3: the law's text in plain words, under its official title (AI, labelled; nothing when there is no checked summary). -->
        <vp-resumo [iniId]="i.iniId" />
        @if (i.stage) { <vp-percurso [iniId]="i.iniId" [stage]="i.stage" /> }
        <!-- The initiatives debated together with it (IniciativasConjuntas); nothing when the file lists none. -->
        <vp-joint [iniId]="i.iniId" />
        <!-- Influência: opinions, hearings and the public consultation of this initiative; nothing when the file has none. -->
        <vp-law-footprint [iniId]="i.iniId" />
        <vp-checked [files]="[f, votesFile()]" />
      } @else {
        <h1>Iniciativa não encontrada</h1>
        <p class="note">Não há nenhuma iniciativa com este número nos dados publicados. <a routerLink="/iniciativas">Ver todas as iniciativas</a></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); }
    .note { margin: 0; font-size: 14px; color: var(--muted); }
  `
})
export class InitiativeComponent {
  /** Route param (official IniId), bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly file = toSignal(inject(ActivityService).file$);
  readonly votesFile = toSignal(inject(VotesService).file$);
  readonly item = computed(() => this.file()?.initiatives[this.id()] ?? null);
  /** Its first-reading vote: the most recent one recorded for it (the same rule as the lists). */
  readonly vote = computed(() => (this.votesFile()?.votes ?? [])
    .filter(v => v.iniId === this.id())
    .sort((a, b) => (b.dates.generalidade ?? '').localeCompare(a.dates.generalidade ?? ''))[0] ?? null);
  readonly parties = computed(() => this.votesFile()?.parties ?? []);
  readonly theme = computed(() => {
    const t = this.item()?.themeId;
    return t ? this.file()?.themes.find(x => x.id === t)?.name ?? null : null;
  });

  private readonly title = pageTitle(
    () => this.file() ? (this.item() ? initiativeName(this.item()!.type, this.item()!.number) : 'Iniciativa não encontrada') : null,
    () => {
      const i = this.item();
      return i ? initiativeDescription(i.type, i.number, i.entrada, authorText(i.authors), i.title) : null;
    }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.item());
}
