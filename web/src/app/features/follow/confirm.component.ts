import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AvisosService } from '../../core/reader/avisos.service';
import { TOKEN_RE } from '../../core/reader/avisos-rules';
import { FollowService } from '../../core/reader/follow.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { PrivateLinkComponent } from './private-link.component';
import { joinDevice } from './join';

type Step = 'ask' | 'busy' | 'done' | 'bad' | 'none' | 'error';

/**
 * /confirmar?t=… : the button of the «Confirma o teu email» email lands here (plan docs/ToDo/plano-seguir-email.md §1.4). Opening the
 * address confirms nothing: email scanners open links on their own, so only the «Confirmar» tap sends the POST. Once confirmed, this
 * browser keeps the link, the address loses its token (history), and the page shows the private link to keep. No referrer leaves this
 * page (_headers), and it is never prerendered or listed.
 */
@Component({
  selector: 'vp-confirm',
  standalone: true,
  imports: [RouterLink, PrivateLinkComponent],
  template: `
    <header class="head"><h1>Confirmar o email</h1></header>
    @switch (step()) {
      @case ('ask') {
        <p class="lede">Falta um passo: carregue em «Confirmar» para começar a receber por email as novidades do que segue.</p>
        <p><button type="button" class="od-btn big" (click)="go()">Confirmar</button></p>
      }
      @case ('busy') { <p class="lede" role="status">A confirmar…</p> }
      @case ('done') {
        <div class="ok" role="status">
          <p class="lede"><b>Pronto.</b> Guarde este link: é a sua página.</p>
          <vp-private-link [token]="token" />
        </div>
      }
      @case ('bad') {
        <p class="lede">Este link já não funciona: passaram mais de 48 horas sem confirmar, ou o pedido foi apagado.</p>
        <p><a class="go-t" routerLink="/seguir">Pedir outra vez em Seguir<span class="go" aria-hidden="true">›</span></a></p>
      }
      @case ('none') {
        <p class="lede">Este endereço não traz o código de confirmação. Abra outra vez o botão do email «Confirma o teu email».</p>
      }
      @case ('error') {
        <p class="lede" role="alert">Não foi possível confirmar agora.</p>
        <p><button type="button" class="od-btn" (click)="go()">Tentar outra vez</button></p>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; max-width: 640px; }
    .head { padding-top: 8px; }
    h1 { margin: 0; font-size: clamp(28px, 5vw, 44px); font-weight: 600; line-height: 1.05; letter-spacing: -.02em; }
    .lede, p { margin: 0; font-size: 17px; line-height: 1.5; }
    .big { min-height: 48px; padding: 0 28px; font-size: 16px; }
    .ok { display: grid; gap: 14px; }
  `
})
export class ConfirmComponent {
  private readonly avisos = inject(AvisosService);
  private readonly follow = inject(FollowService);
  private readonly router = inject(Router);
  private readonly title = pageTitle(() => 'Confirmar o email');
  private readonly robots = noIndex();

  /** ?t= (withComponentInputBinding). */
  readonly t = input<string | undefined>(undefined);
  readonly step = signal<Step>('ask');
  token = '';

  ngOnInit(): void {
    if (!TOKEN_RE.test(this.t() ?? '')) this.step.set('none');
  }

  async go(): Promise<void> {
    const t = this.t() ?? this.token;
    if (!TOKEN_RE.test(t)) { this.step.set('none'); return; }
    this.step.set('busy');
    const a = await this.avisos.confirm(t);
    if (a.status === 404) { this.step.set('bad'); return; }
    if (a.status !== 200 || !a.body) { this.step.set('error'); return; }
    this.token = t;
    await joinDevice(this.avisos, this.follow, t, a.body);
    this.step.set('done');
    // The token leaves the address bar and the history (the page itself keeps showing the link).
    void this.router.navigate([], { queryParams: { t: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
