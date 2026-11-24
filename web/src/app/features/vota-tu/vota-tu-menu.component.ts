import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, untracked } from '@angular/core';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { VotaTuLobbyService } from './vota-tu-lobby.service';

/** The ten neutral dots of the Funil's picture: no party colour, so no party looks closer. */
const FUNIL_DOTS = ['#9AA39D', '#2E5E48', '#E3C11B', '#5C6660', '#C9D1CC', '#046A38', '#6E9C83', '#B49A5A', '#163A2B', '#8FBFA4']
  .map((c, i) => { const a = 2 * Math.PI * i / 10 - Math.PI / 2; return { c, x: +(50 + 36 * Math.cos(a)).toFixed(1), y: +(50 + 38 * Math.sin(a)).toFixed(1) }; });

interface Item { id: string; t: string; m: string; pic: string; href?: string }

/**
 * The menu that opens on the header's «Vota tu!» button (and on the phone's raised disc): the 15-minute path first, then every game and the
 * two explainers as tiles, then the games lobby and the voting record. Nothing in it is a result: no party, no score, no recommendation.
 * One component, two shapes: a small sheet under the button on a PC (mode "pop") and a bottom sheet above the tab bar on a phone ("sheet").
 * Both are in the page and the CSS shows the one that fits; the open state is the lobby service's, so they never disagree.
 * Docs: docs/design.md §10.1.
 */
@Component({
  selector: 'vp-vota-tu-menu',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': '"vm-host vm-" + mode()', '(focusout)': 'onFocusOut($event)' },
  template: `
    @if (lobby.menuOpen()) {
      @if (mode() === 'sheet') { <div class="vm-back" (click)="lobby.closeMenu()"></div> }
      <div class="vm" role="dialog" aria-label="Vota tu" [id]="'vota-tu-menu-' + mode()">
        <a class="vm-route" routerLink="/vota-tu" (click)="go($event, 'percurso')">
          <span class="n" aria-hidden="true">15 min</span>
          <span class="t"><b>O teu percurso</b><span>Do que queres mudar até ao partido que diz, faz e vota como tu</span></span>
        </a>
        <div class="vm-tiles">
          @for (g of items; track g.id) {
            @if (g.href) {
              <a class="vm-tile" [href]="g.href" (click)="lobby.closeMenu()"><span class="pic" [class]="'pic ' + g.pic" aria-hidden="true"><i></i></span><b>{{ g.t }}</b><span class="tag">{{ g.m }}</span></a>
            } @else {
              <a class="vm-tile" routerLink="/vota-tu" [queryParams]="{ jogo: g.id }" (click)="go($event, g.id)">
                <span class="pic" [class]="'pic ' + g.pic" aria-hidden="true">
                  @if (g.id === 'funil') { @for (d of dots; track $index) { <i [style.background]="d.c" [style.left.%]="d.x" [style.top.%]="d.y"></i> } <span class="you"></span> }
                  @else if (g.id === 'cartas') { <span class="arc"></span><span class="arc on"></span> }
                  @else if (g.id === 'cegas') { <span></span><span></span><span class="r"></span><span></span> }
                  @else if (g.id === 'quem') { <i></i><i class="m"></i><i></i><b>?</b> }
                  @else if (g.id === 'claras') { <b>«»</b> }
                  @else if (g.id === 'mini') { <i></i><i></i><i></i> }
                  @else if (g.id === 'duo') { <i></i><i></i><span class="ph"></span> }
                  @else { <span class="cd"></span> }
                </span><b>{{ g.t }}</b><span class="tag">{{ g.m }}</span>
              </a>
            }
          }
        </div>
        <p class="vm-note">Nada é uma recomendação de voto.</p>
        <div class="vm-foot">
          <a routerLink="/vota-tu" [queryParams]="{ jogo: 'hub' }" (click)="go($event, 'hub')">Todos os jogos</a>
          <a routerLink="/vota-tu/registo" (click)="lobby.closeMenu()">O meu registo</a>
        </div>
      </div>
    }`,
  styleUrl: './vota-tu-menu.component.css'
})
export class VotaTuMenuComponent {
  readonly mode = input<'pop' | 'sheet'>('pop');
  readonly lobby = inject(VotaTuLobbyService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly dots = FUNIL_DOTS;
  /** Posso votar? first: it is the one-minute door for someone who has never voted. */
  readonly items: Item[] = [
    { id: 'primeira', t: 'Posso votar?', m: '1 min', pic: 'pic-q' },
    { id: 'funil', t: 'Funil', m: '4 min', pic: 'pic-fg' },
    { id: 'cartas', t: 'Maioria', m: '3 min', pic: 'pic-mj' },
    { id: 'cegas', t: 'Às cegas', m: '5 min', pic: 'pic-b' },
    { id: 'quem', t: 'Caso aberto', m: '5 min', pic: 'pic-qa' },
    { id: 'claras', t: 'Às claras', m: '6 min', pic: 'pic-ac' },
    { id: 'mini', t: 'Questionário', m: '3 min', pic: 'pic-c' },
    { id: 'duo', t: 'A dois', m: '6 min', pic: 'pic-two' },
    { id: 'parlamento', t: 'Parlamento', m: 'Animação', pic: 'pic-x', href: '/explicador/' },
    { id: 'voto', t: 'Como se vota', m: 'Animação', pic: 'pic-v', href: '/explicador/4-voto.html' }
  ];
  private opener: HTMLElement | null = null;

  constructor() {
    // Opening: remember what had the focus (to give it back) and put it on the first line of the menu that is actually shown.
    effect(() => {
      const open = this.lobby.menuOpen();
      untracked(() => {
        if (open) {
          this.opener = (document.activeElement as HTMLElement) ?? null;
          setTimeout(() => { const a = this.host.nativeElement.querySelector<HTMLElement>('.vm-route'); if (a && a.offsetParent !== null) a.focus({ preventScroll: true }); });
        }
      });
    });
    // Escape closes it and gives the focus back; so does going anywhere.
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape' && this.lobby.menuOpen()) { this.lobby.closeMenu(); this.opener?.focus({ preventScroll: true }); } };
    // A click anywhere else closes it. The buttons that open it carry [data-vt-opener] so their own click is not read as "outside".
    const away = (e: MouseEvent): void => {
      const t = e.target as HTMLElement;
      if (this.lobby.menuOpen() && !this.host.nativeElement.contains(t) && !t.closest('[data-vt-opener]')) this.lobby.closeMenu();
    };
    document.addEventListener('keydown', esc); document.addEventListener('click', away);
    const sub = this.router.events.pipe(filter(e => e instanceof NavigationStart)).subscribe(() => this.lobby.closeMenu());
    inject(DestroyRef).onDestroy(() => { document.removeEventListener('keydown', esc); document.removeEventListener('click', away); sub.unsubscribe(); });
  }

  /** Tabbing out of the menu closes it (a keyboard reader should not be left walking behind an open sheet). */
  onFocusOut(e: FocusEvent): void {
    const to = e.relatedTarget as HTMLElement | null;
    if (to && !this.host.nativeElement.contains(to) && !to.closest('[data-vt-opener]')) this.lobby.closeMenu();
  }

  /**
   * A line of the menu. Already on the games page, the click goes to the page without a navigation (the router ignores a link to the page you are
   * on, and the page is already mounted); anywhere else it is the link it looks like, and the page reads ?jogo= when it opens.
   */
  go(e: Event, target: string): void {
    this.lobby.closeMenu();
    const url = this.router.url.split(/[?#]/)[0];
    if (url === '/vota-tu') { e.preventDefault(); this.lobby.goto(target); }
    else if (target === 'percurso') { e.preventDefault(); void this.router.navigateByUrl('/vota-tu'); }
  }
}
