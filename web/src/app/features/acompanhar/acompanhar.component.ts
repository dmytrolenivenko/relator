import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FollowService } from '../../core/reader/follow.service';
import { IconComponent } from '../../core/ui/icon.component';
import { pageTitle } from '../../core/site/page-title';
import { THEMES } from '../../core/site/themes';
import { RevealDirective } from '../../shared/reveal.directive';
import { HomeLayersComponent } from '../home/home-layers.component';

/**
 * Acompanhar: the landing page of the branch that holds everything to follow (docs/design.md §6.1). The three sections as the
 * home page shows them (vp-home-layers, with their symbols and tints here), then the two ways across them: Temas (one subject
 * at a time) and Seguidos (what is new in what this browser follows). Vota tu is the other branch, and is not repeated here.
 */
@Component({
  selector: 'vp-acompanhar',
  standalone: true,
  imports: [RouterLink, IconComponent, RevealDirective, HomeLayersComponent],
  template: `
    <div class="hub">
      <header class="hub-head">
        <h1>Acompanhar</h1>
        <p class="lede">O que o Parlamento decide, para onde vai o dinheiro público e quem é ouvido, lido dos ficheiros oficiais.</p>
      </header>

      <vp-home-layers [hub]="true" />

      <ul class="hub-cards tight" vpReveal aria-label="Temas e Seguidos">
        <li><a class="hub-card" routerLink="/temas" [style.--sec]="tint.temas" [style.--band]="band.temas">
          <span class="hub-k"><vp-icon name="temas" />Temas</span>
          <p class="hub-ask">Um assunto de cada vez, nas três secções.</p>
          <div class="hub-row">
            <p class="hub-n"><b>{{ themes.length }}</b> temas</p>
          </div>
          <p class="hub-use">{{ themeNames }}</p>
        </a></li>
        <li><a class="hub-card" [routerLink]="following() ? '/seguir' : '/entidades'" [style.--sec]="tint.seguir" [style.--band]="band.seguir">
          <span class="hub-k"><vp-icon name="seguir" />Seguidos</span>
          <p class="hub-ask">O que mudou no que segue?</p>
          <div class="hub-row">
            @if (following(); as n) {
              <p class="hub-n"><b>{{ n }}</b> {{ n === 1 ? 'seguido' : 'seguidos' }}<span class="more">: {{ n === 1 ? 'empresa ou organismo' : 'empresas e organismos' }}</span></p>
            } @else {
              <p class="hub-n"><b>Ainda sem seguidos</b></p>
            }
          </div>
          @if (following()) {
            <p class="hub-use">Os contratos novos desde a última visita. A lista fica só neste navegador.</p>
          } @else {
            <p class="hub-use">Abra a página de uma empresa ou de um organismo e escolha «Seguir»: os contratos novos aparecem aqui. A lista fica só neste navegador.</p>
          }
        </a></li>
      </ul>
    </div>
  `,
  styles: `
    .hub-ask { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.3; color: var(--ink); }
    .hub-row { display: contents; }
    .viz { display: none; }
    .hub-use { margin: 0; font-size: 14.5px; line-height: 1.45; color: var(--muted); }
  `
})
export class AcompanharComponent {
  private readonly title = pageTitle(
    () => 'Acompanhar',
    () => 'Tudo o que se pode acompanhar: o que o Parlamento decide, para onde vai o dinheiro público, quem é ouvido nas leis, os temas e o que segue.'
  );
  readonly themes = THEMES;
  readonly tint = { temas: '#4A7F63', seguir: '#8A6D2F' };
  readonly band = { temas: '#EEF5F0', seguir: '#F8F4EA' };
  readonly themeNames = THEMES.map(t => t.label).join(' · ');
  private readonly follow = inject(FollowService);
  readonly following = computed(() => this.follow.follows().length);
}
