import { Component, ElementRef, OnDestroy, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../../core/reader/avisos.service';
import { CONSENT_TEXT, POLITICAL_TEXT, FREQUENCY_TEXT, isPolitical, toServer } from '../../core/reader/avisos-rules';
import { FollowService } from '../../core/reader/follow.service';
import { SectionHeadComponent } from '../../shared/ui/section-head.component';

type Mode = 'closed' | 'form' | 'sent' | 'link' | 'link-sent';

/** What a refused answer says (the Worker's `error`, or no answer at all). */
const ERRORS: Record<string, string> = {
  email: 'Esse email não parece completo.',
  consent: 'Falta marcar a caixa de receber por email.',
  turnstile: 'A verificação falhou. Tente outra vez.',
  indisponivel: 'Os avisos por email não estão disponíveis agora. Tente mais tarde.',
  rede: 'Sem ligação. Tente outra vez.'
};

/**
 * «Receber as novidades por email» at the end of /seguir (plan docs/ToDo/plano-seguir-email.md §1.2, §7). Closed until clicked; only
 * then is the Turnstile check loaded. The list sent is this browser's; a party goes only with the second, separate box. The answers
 * never say whether the email was already registered (the Worker answers the same).
 */
@Component({
  selector: 'vp-avisos-form',
  standalone: true,
  imports: [RouterLink, SectionHeadComponent],
  template: `
    <section class="grp av" aria-labelledby="h-av">
      <vp-section-head id="h-av" title="Receber por email" />
      @if (avisos.link(); as l) {
        <p class="av-on"><b>Recebe as novidades por email.</b> A lista deste navegador também está na sua página.
          <a class="go-t" [routerLink]="['/eu', l.token]">A sua página<span class="go" aria-hidden="true">›</span></a></p>
      } @else {
        @switch (mode()) {
          @case ('closed') {
            <p class="hint">Um email curto só nos dias com novidades do que segue, com um link para a sua página. Sem registo: só o email.</p>
            <p class="av-acts">
              <button type="button" class="od-btn" (click)="open('form')">Receber as novidades por email</button>
              <button type="button" class="av-link" (click)="open('link')">Já confirmou? Receber o link outra vez</button>
            </p>
          }
          @case ('form') {
            <form class="av-f" (submit)="$event.preventDefault(); send()" novalidate>
              <label class="av-l">Email
                <input type="email" name="email" autocomplete="email" inputmode="email" required [value]="email()" (input)="email.set($any($event.target).value)" />
              </label>
              <fieldset class="av-fs">
                <legend>Quando</legend>
                @for (f of freqs; track f.v) {
                  <label class="av-r"><input type="radio" name="freq" [value]="f.v" [checked]="freq() === f.v" (change)="freq.set(f.v)" /> {{ f.t }}</label>
                }
              </fieldset>
              <label class="av-c"><input type="checkbox" [checked]="consent()" (change)="consent.set($any($event.target).checked)" /> <span>{{ consentText }}</span></label>
              @if (hasParty()) {
                <label class="av-c"><input type="checkbox" [checked]="political()" (change)="political.set($any($event.target).checked)" />
                  <span>{{ politicalText }} <small class="hint">Sem esta caixa, os partidos ficam só neste navegador e o resto é enviado.</small></span></label>
              }
              <div class="av-ts" #ts></div>
              @if (error()) { <p class="av-err" role="alert">{{ error() }}</p> }
              <p class="av-acts">
                <button type="submit" class="od-btn" [disabled]="busy() || !canSend()">{{ busy() ? 'A enviar…' : 'Enviar' }}</button>
                <button type="button" class="av-link" (click)="close()">Cancelar</button>
              </p>
              <p class="hint">Guardamos o email, o que segue (códigos, sem nomes), a frequência e as datas do consentimento e dos envios. Nada mais. <a routerLink="/privacidade">Privacidade</a></p>
            </form>
          }
          @case ('sent') {
            <div class="av-done" role="status">
              <p><b>Enviámos um email para {{ email() }}.</b> Abra-o e carregue em «Confirmar o email». Até lá não recebe nada.</p>
              @if (keptHere()) { <p class="hint">Os partidos ficam só neste navegador.</p> }
              <button type="button" class="av-link" (click)="open('form')">Não chegou? Enviar outra vez</button>
            </div>
          }
          @case ('link') {
            <form class="av-f" (submit)="$event.preventDefault(); sendLink()" novalidate>
              <label class="av-l">O email que confirmou
                <input type="email" name="email" autocomplete="email" inputmode="email" required [value]="email()" (input)="email.set($any($event.target).value)" />
              </label>
              <div class="av-ts" #ts></div>
              @if (error()) { <p class="av-err" role="alert">{{ error() }}</p> }
              <p class="av-acts">
                <button type="submit" class="od-btn" [disabled]="busy() || !email().trim() || !token()">{{ busy() ? 'A enviar…' : 'Enviar o link' }}</button>
                <button type="button" class="av-link" (click)="close()">Cancelar</button>
              </p>
            </form>
          }
          @case ('link-sent') {
            <p class="av-done" role="status"><b>Se o email estiver registado, enviámos o link para a sua página.</b></p>
          }
        }
      }
    </section>
  `,
  styles: `
    .grp { display: grid; gap: 10px; min-width: 0; }
    .hint { margin: 0; font-size: 14px; color: var(--muted); max-width: 70ch; }
    .av-on, .av-done p { margin: 0; max-width: 70ch; }
    .av-on .go-t { margin-left: 6px; font-weight: 600; }
    .av-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin: 0; }
    .av-link { padding: 0; border: 0; background: none; font: 600 14px var(--sans); color: var(--green); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; min-height: 40px; }
    .av-f { display: grid; gap: 14px; max-width: 560px; }
    .av-l { display: grid; gap: 6px; font-size: 14px; font-weight: 600; }
    .av-fs { margin: 0; padding: 0; border: 0; display: grid; gap: 6px; }
    .av-fs legend { padding: 0; margin-bottom: 4px; font-size: 14px; font-weight: 600; }
    .av-r, .av-c { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; line-height: 1.45; cursor: pointer; }
    .av-c span { display: grid; gap: 2px; }
    .av-ts { min-height: 65px; }
    .av-err { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink); }
    .av-done { display: grid; gap: 8px; padding: 14px 16px; border-left: 3px solid var(--green); background: var(--green-soft); border-radius: 0 6px 6px 0; }
  `
})
export class AvisosFormComponent implements OnDestroy {
  readonly avisos = inject(AvisosService);
  private readonly follow = inject(FollowService);

  readonly consentText = CONSENT_TEXT;
  readonly politicalText = POLITICAL_TEXT;
  readonly freqs = (['daily', 'weekly'] as const).map(v => ({ v, t: FREQUENCY_TEXT[v] }));

  readonly mode = signal<Mode>('closed');
  readonly email = signal('');
  readonly freq = signal<'daily' | 'weekly'>('daily');
  readonly consent = signal(false);
  readonly political = signal(false);
  readonly token = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly keptHere = signal(false);
  readonly hasParty = computed(() => this.follow.follows().some(f => isPolitical(f.kind)));
  readonly canSend = computed(() => !!this.email().trim() && this.consent() && !!this.token());

  private readonly tsEl = viewChild<ElementRef<HTMLElement>>('ts');
  private widget: { reset: () => void; remove: () => void } | null = null;
  /** The check is drawn each time a form with its box appears (an answer is good for one request only). */
  private readonly mount = effect(() => {
    const el = this.tsEl()?.nativeElement;
    untracked(() => {
      this.widget?.remove(); this.widget = null; this.token.set('');
      if (!el) return;
      this.avisos.turnstile(el, t => this.token.set(t))
        .then(w => { if (this.tsEl()?.nativeElement === el) this.widget = w; else w.remove(); })
        .catch(() => this.error.set('A verificação não carregou. Verifique a ligação e tente outra vez.'));
    });
  });

  open(m: Mode): void { this.error.set(''); this.mode.set(m); }
  close(): void { this.error.set(''); this.mode.set('closed'); }

  async send(): Promise<void> {
    if (!this.canSend() || this.busy()) return;
    this.busy.set(true); this.error.set('');
    const a = await this.avisos.subscribe({
      email: this.email().trim(), frequency: this.freq(), follows: toServer(this.follow.follows()),
      consent: this.consent(), political: this.hasParty() && this.political(), turnstile: this.token()
    });
    this.busy.set(false);
    if (a.status === 200 && a.body?.ok) { this.keptHere.set((a.body.local ?? []).length > 0); this.mode.set('sent'); return; }
    this.refused(a.body?.error ?? (a.status ? 'indisponivel' : 'rede'));
  }

  async sendLink(): Promise<void> {
    if (!this.email().trim() || !this.token() || this.busy()) return;
    this.busy.set(true); this.error.set('');
    const a = await this.avisos.resendLink(this.email().trim(), this.token());
    this.busy.set(false);
    if (a.status === 200) { this.mode.set('link-sent'); return; }
    this.refused(a.body?.error ?? (a.status ? 'indisponivel' : 'rede'));
  }

  private refused(code: string): void {
    this.error.set(ERRORS[code] ?? ERRORS['indisponivel']);
    this.widget?.reset();
  }

  ngOnDestroy(): void { this.widget?.remove(); }
}
