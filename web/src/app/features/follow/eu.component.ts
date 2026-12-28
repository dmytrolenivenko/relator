import { Component, OnDestroy, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { AvisosService, StateAnswer } from '../../core/reader/avisos.service';
import { AvisosState, FREQUENCY_TEXT, POLITICAL_TEXT, TOKEN_RE, isPolitical } from '../../core/reader/avisos-rules';
import { FollowService } from '../../core/reader/follow.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { FollowComponent } from './follow.component';
import { PrivateLinkComponent } from './private-link.component';
import { joinDevice } from './join';

type Load = 'loading' | 'ok' | 'gone' | 'error' | 'deleted';

/**
 * /eu/<token>: the private page (plan docs/ToDo/plano-seguir-email.md §1.7, F4). Whoever has the link has the page: no account. The list
 * comes from the server (/api/eu: codes only) and joins this browser's; the screen is /seguir's (FollowComponent with `eu`), plus «Gerir»:
 * frequency, the political consent, stop or start the emails, copy the link, a new link, «Apagar tudo». The page sends no referrer
 * (_headers and a meta), is noindex, never prerendered, never counted (no analytics event carries its address).
 */
@Component({
  selector: 'vp-eu',
  standalone: true,
  imports: [FollowComponent, PrivateLinkComponent, RouterLink, SectionHeadComponent],
  template: `
    @switch (load()) {
      @case ('loading') { <p class="loading" data-loading>A carregar…</p> }
      @case ('gone') {
        <header class="head"><h1>A sua página</h1></header>
        <p class="lede">Este link já não abre nenhuma página: foi substituído por um mais recente, ou a página foi apagada.</p>
        <p><a class="go-t" routerLink="/seguir">Pedir o link outra vez em Seguir<span class="go" aria-hidden="true">›</span></a></p>
      }
      @case ('error') {
        <header class="head"><h1>A sua página</h1></header>
        <p class="lede" role="alert">Não foi possível abrir a página agora.</p>
        <p><button type="button" class="od-btn" (click)="fetch()">Tentar outra vez</button></p>
      }
      @case ('deleted') {
        <header class="head"><h1>A sua página</h1></header>
        <p class="lede" role="status"><b>Apagado.</b> O email, a lista e o registo de envios saíram do servidor; o link já não abre nada.</p>
        <p class="hint">A lista deste navegador continua em <a routerLink="/seguir">Seguir</a>, só aqui.</p>
      }
      @case ('ok') {
        @let s = state()!;
        <vp-follow-page [eu]="s">
          <div eu-top class="eu-top">
            @if (stop() && s.status === 'active') {
              <div class="eu-stop" role="region" aria-label="Deixar de receber">
                <p><b>Deixar de receber os emails?</b> A página e a lista ficam; pode voltar a receber aqui.</p>
                <p class="g-acts">
                  <button type="button" class="od-btn" [disabled]="busy()" (click)="act({ receive: false }, 'Deixou de receber os emails.'); stop.set(false)">Deixar de receber</button>
                  <button type="button" class="od-btn" (click)="stop.set(false)">Continuar a receber</button>
                </p>
              </div>
            }
            <p class="eu-who">
              @switch (s.status) {
                @case ('active') { Os avisos vão para <b>{{ s.email }}</b> · {{ freqText[s.frequency] }}. }
                @case ('unsubscribed') { Não recebe avisos por email ({{ s.email }}). A página continua aqui. }
                @case ('pending') { Falta confirmar o email: abra o email «Confirma o teu email» e carregue no botão. }
                @case ('bounced') { Os emails para {{ s.email }} voltaram para trás: não enviamos mais para lá. }
              }
            </p>
            <p class="hint">Quem tiver este link vê esta página: não o reencaminhe.</p>
          </div>
          <section eu-end id="gerir" class="grp gerir" aria-labelledby="h-gerir">
            <vp-section-head id="h-gerir" title="Gerir" />
            @if (s.status !== 'pending' && s.status !== 'bounced') {
              <fieldset class="g-fs" [disabled]="busy()">
                <legend>Quando</legend>
                @for (f of freqs; track f.v) {
                  <label class="g-r"><input type="radio" name="freq" [checked]="s.frequency === f.v" (change)="act({ frequency: f.v }, 'Frequência mudada.')" /> {{ f.t }}</label>
                }
              </fieldset>
              @if (hasParty() || s.political) {
                <label class="g-c"><input type="checkbox" [checked]="s.political" [disabled]="busy()" (change)="politicalChange($any($event.target).checked)" />
                  <span>{{ politicalText }} <small class="hint">Sem esta caixa, os partidos ficam só neste navegador e não entram nos emails.</small></span></label>
              }
              <p class="g-acts">
                @if (s.status === 'active') { <button type="button" class="od-btn" [disabled]="busy()" (click)="act({ receive: false }, 'Deixou de receber os emails.')">Deixar de receber</button> }
                @else { <button type="button" class="od-btn" [disabled]="busy()" (click)="act({ receive: true }, 'Volta a receber os emails.')">Voltar a receber</button> }
                <button type="button" class="od-btn" [disabled]="busy()" (click)="newLink()">Gerar novo link</button>
              </p>
              @if (msg()) { <p class="g-msg" role="status">{{ msg() }}</p> }
              <p class="hint">Um link novo faz o antigo deixar de funcionar (por exemplo, se o reencaminhou por engano).</p>
            }
            <vp-private-link [token]="token()" [open]="false" />
            <div class="g-del">
              @if (!sure()) {
                <button type="button" class="od-btn" [disabled]="busy()" (click)="sure.set(true)">Apagar tudo</button>
              } @else {
                <p>Apagar do servidor o email, a lista e o registo de envios? Não há volta atrás.</p>
                <p class="g-acts">
                  <button type="button" class="od-btn" [disabled]="busy()" (click)="remove()">Sim, apagar tudo</button>
                  <button type="button" class="od-btn" (click)="sure.set(false)">Cancelar</button>
                </p>
                @if (delErr()) { <p class="g-msg" role="alert">Não foi possível apagar agora. Tente outra vez.</p> }
              }
            </div>
          </section>
        </vp-follow-page>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; }
    .head { padding-top: 8px; }
    h1 { margin: 0; font-size: clamp(28px, 5vw, 44px); font-weight: 600; line-height: 1.05; letter-spacing: -.02em; }
    .lede, p { margin: 0; }
    .lede { font-size: 17px; line-height: 1.5; max-width: 64ch; }
    .loading { color: var(--muted); }
    .hint { margin: 0; font-size: 14px; color: var(--muted); max-width: 70ch; }
    .eu-top { display: grid; gap: 4px; }
    .eu-who { font-size: 16px; }
    .eu-stop { display: grid; gap: 10px; margin-bottom: 8px; padding: 14px 16px; border-left: 3px solid var(--green); background: var(--green-soft); border-radius: 0 6px 6px 0; }
    .grp { display: grid; gap: 14px; min-width: 0; max-width: 640px; }
    .g-fs { margin: 0; padding: 0; border: 0; display: grid; gap: 6px; }
    .g-fs legend { padding: 0; margin-bottom: 4px; font-size: 14px; font-weight: 600; }
    .g-r, .g-c { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; line-height: 1.45; cursor: pointer; }
    .g-c span { display: grid; gap: 2px; }
    .g-acts { display: flex; flex-wrap: wrap; gap: 8px; }
    .g-del { display: grid; justify-items: start; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line); }
    .g-msg { font-size: 14px; font-weight: 600; }
  `
})
export class EuComponent implements OnDestroy {
  private readonly avisos = inject(AvisosService);
  private readonly follow = inject(FollowService);
  private readonly router = inject(Router);
  private readonly meta = inject(Meta);
  private readonly title = pageTitle(() => 'A sua página');
  private readonly robots = noIndex();

  /** :token (withComponentInputBinding). */
  readonly token = input.required<string>();
  /** ?parar=1: the email's «Deixar de receber» link (the mail app's own button unsubscribes in one click, List-Unsubscribe). */
  readonly parar = input<string | undefined>(undefined);
  readonly stop = signal(false);
  readonly load = signal<Load>('loading');
  readonly state = signal<AvisosState | null>(null);
  readonly busy = signal(false);
  readonly msg = signal('');
  readonly sure = signal(false);
  readonly delErr = signal(false);
  readonly freqText = FREQUENCY_TEXT;
  readonly freqs = (['daily', 'weekly'] as const).map(v => ({ v, t: FREQUENCY_TEXT[v] }));
  readonly politicalText = POLITICAL_TEXT;
  readonly hasParty = computed(() => this.follow.follows().some(f => isPolitical(f.kind)));

  constructor() {
    // Belt and braces with _headers (which a page reached inside the app never gets): no link leaves with this address as the referrer.
    this.meta.updateTag({ name: 'referrer', content: 'no-referrer' });
  }

  /** Each token (a new link included) is loaded once. */
  private readonly onToken = effect(() => { const t = this.token(); untracked(() => this.fetch(t)); });

  async fetch(t = this.token()): Promise<void> {
    if (!TOKEN_RE.test(t)) { this.load.set('gone'); return; }
    this.load.set('loading');
    const a = await this.avisos.load(t);
    if (a.status === 404) {
      if (this.avisos.link()?.token === t) this.avisos.disconnect();
      this.load.set('gone'); return;
    }
    if (a.status !== 200 || !a.body) { this.load.set('error'); return; }
    this.state.set(a.body.status === 'pending' ? a.body : await joinDevice(this.avisos, this.follow, t, a.body));
    this.stop.set(this.parar() === '1');
    this.load.set('ok');
    if (location.hash === '#gerir') setTimeout(() => document.getElementById('gerir')?.scrollIntoView(), 300);
  }

  async act(ops: Parameters<AvisosService['manage']>[1], done: string): Promise<void> {
    this.busy.set(true); this.msg.set('');
    const a = await this.avisos.manage(this.token(), ops);
    this.busy.set(false);
    this.after(a, done);
  }

  politicalChange(on: boolean): void {
    void this.act({ political: on, ...(on ? { add: this.follow.follows().filter(f => isPolitical(f.kind)).map(f => ({ kind: f.kind, ref: f.ref })) } : {}) },
      on ? 'Os partidos que segue entram nos emails.' : 'Os partidos saíram do servidor; ficam só neste navegador.');
  }

  async newLink(): Promise<void> {
    this.busy.set(true); this.msg.set('');
    const a = await this.avisos.manage(this.token(), { newLink: true });
    this.busy.set(false);
    if (a.status === 200 && a.body?.token) {
      this.avisos.connect(a.body.token);
      this.state.set(a.body);
      await this.router.navigate(['/eu', a.body.token], { replaceUrl: true });
      this.msg.set('Link novo: o antigo já não abre esta página. Guarde este.');
      return;
    }
    this.after(a, '');
  }

  async remove(): Promise<void> {
    this.busy.set(true); this.delErr.set(false);
    const a = await this.avisos.remove(this.token());
    this.busy.set(false);
    if (a.status === 200 || a.status === 404) { this.avisos.disconnect(); this.load.set('deleted'); return; }
    this.delErr.set(true);
  }

  private after(a: StateAnswer, done: string): void {
    if (a.status === 200 && a.body) { this.state.set(a.body); this.msg.set(done); return; }
    if (a.status === 404) { this.avisos.disconnect(); this.load.set('gone'); return; }
    this.msg.set('Não foi possível guardar agora. Tente outra vez.');
  }

  ngOnDestroy(): void {
    this.meta.removeTag('name="referrer"');
  }
}
