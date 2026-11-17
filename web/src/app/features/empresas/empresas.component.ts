import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AnalyticsService } from '../../core/site/analytics.service';
import { PRIVACY_CONTACT } from '../privacy/privacy.contact';

/**
 * Para empresas (docs/produto.md §4): what a company that sells to the State can use today, as the questions each screen
 * answers, plus what is planned. Footer link only. Everything is free until tested (docs/dinheiro/plano.md §9, decision 2):
 * no prices, no sign-up, no promise of a product that does not exist. Every card points at a live screen; the "Em
 * preparação" list names releases of docs/dinheiro/plano.md §8b, without dates. The feedback box is the entity page's
 * (same endpoint, redacted by the Worker, nothing about the visitor).
 */
@Component({
  selector: 'vp-empresas',
  standalone: true,
  imports: [RouterLink],
  template: `
    <h1>Para empresas</h1>
    <p class="lede">Para quem vende ao Estado, ou quer começar. Tudo o que está aqui é gratuito enquanto o testamos, e cada número leva ao contrato publicado no Portal BASE.</p>

    <h2>O que pode usar hoje</h2>
    <ul class="cards">
      <li><a routerLink="/agenda">
        <i>Que contratos da minha área terminam em breve?</i>
        <b>Agenda de contratos</b>
        <span>Contratos de serviços e de arrendamento a partir de 5 000 € que, segundo o comprador, terminam nos próximos meses. Filtre por concelho, categoria e valor; veja quem os tem, como foram adjudicados e se o comprador já assinou outro.</span>
      </a></li>
      <li><a routerLink="/procurar">
        <i>O que ganhou um concorrente, e de quem?</i>
        <b>Página de cada empresa</b>
        <span>Os contratos de 2025 e 2026 de cada empresa: por ano, os compradores, os maiores contratos, cada um com a ligação ao Portal BASE.</span>
      </a></li>
      <li><a routerLink="/procurar">
        <i>O que compra este organismo, e a quem?</i>
        <b>Página de cada comprador público</b>
        <span>O que cada câmara, escola, hospital ou ministério contratou, a que fornecedores, e que parte foi por ajuste direto.</span>
      </a></li>
      <li><a routerLink="/seguir">
        <i>Há contratos novos desde a última vez?</i>
        <b>Seguir</b>
        <span>Siga empresas e compradores e veja o que é novo desde a sua última visita. Fica só neste navegador: sem conta, sem registo.</span>
      </a></li>
      <li><a routerLink="/concorrencia">
        <i>Como compra o Estado no meu setor?</i>
        <b>Barómetro</b>
        <span>A que valores os compradores deixam o ajuste direto, em que meses compram cada tipo de serviço, quanta concorrência há em cada categoria.</span>
      </a></li>
      <li><a routerLink="/concorrencia">
        <i>Preciso destes dados num relatório.</i>
        <b>Descarregar e citar</b>
        <span>Cada página de empresa descarrega-se em JSON, com a fonte de cada valor. Os gráficos do Barómetro incorporam-se num site.</span>
      </a></li>
    </ul>

    <h2>Veja a sua empresa</h2>
    <form class="box" role="search" (submit)="search($event)">
      <label class="sr-only" for="eq">Procurar uma empresa ou organismo público</label>
      <input id="eq" type="search" [value]="query()" (input)="query.set($any($event.target).value)" placeholder="Nome da empresa ou NIF" autocomplete="off">
      <button type="submit">Procurar</button>
    </form>
    <p class="small">Há uma página para cada empresa e organismo com pelo menos 3 contratos, ou 1 M€ em contratos, em 2025 e 2026.</p>

    <h2>Em preparação</h2>
    <ul class="plain">
      <li><b>Porque sem concurso:</b> o fundamento legal de cada ajuste direto, como o comprador o escreveu.</li>
      <li><b>Modificações:</b> contratos alterados depois de assinados, e em quanto.</li>
      <li><b>Concursos:</b> que empresas o comprador indicou como concorrentes.</li>
      <li><b>Fim previsto</b> na página de cada empresa: os seus contratos que terminam em breve.</li>
      <li><b>Raio-X do município:</b> o que cada município contratou, ao lado dos outros 307.</li>
    </ul>
    <p class="small">Não há planos pagos. Se um dia houver, as páginas públicas continuam gratuitas.</p>

    <div class="block">
      <h2><label for="efb">O que precisava de saber para vender ao Estado?</label></h2>
      <p class="small">Não escreva dados pessoais. O que nos disser decide o que construímos a seguir.</p>
      <textarea id="efb" rows="3" maxlength="500" [value]="text()" (input)="text.set($any($event.target).value); sent.set(false)"></textarea>
      <div class="fb-row">
        <button type="button" class="btn" [disabled]="!text().trim()" (click)="send()">Enviar</button>
        <span class="small">{{ text().length }}/500</span>
        @if (sent()) { <span class="ok" role="status">Obrigado, recebemos a sua mensagem.</span> }
      </div>
      <p class="small">Na página da sua empresa, o botão «É a sua empresa?» diz-nos que gostaria de a gerir. Para falar connosco: <a [href]="'mailto:' + contact">{{ contact }}</a>.</p>
    </div>
  `,
  styles: `
    :host { display: grid; gap: 18px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; line-height: 1.05; }
    h2 { margin: 14px 0 0; font-size: 22px; font-weight: 600; }
    .lede { margin: 0; max-width: 62ch; color: var(--muted); font-size: 18px; }
    .box { display: flex; gap: 8px; max-width: 560px; }
    .box input { flex: 1; min-width: 0; padding: 12px 14px; font: inherit; border: 1px solid var(--line-strong); border-radius: 10px; background: #fff; }
    .box button, .btn { padding: 12px 18px; font: 600 16px var(--sans); color: #fff; background: var(--green); border: 0; border-radius: 10px; cursor: pointer; }
    .btn:disabled { opacity: .5; cursor: default; }
    .cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
    .cards a { display: grid; gap: 6px; align-content: start; height: 100%; padding: 16px; color: inherit; text-decoration: none; border: 1px solid var(--line); border-radius: 12px; background: #fff; }
    .cards a:hover { border-color: var(--green); background: var(--green-soft); }
    .cards i { font-style: normal; font-size: 15px; color: var(--muted); }
    .cards b { font-size: 20px; color: var(--green); }
    .cards span { color: var(--muted); }
    .plain { margin: 0; padding-left: 20px; display: grid; gap: 6px; max-width: 72ch; }
    .small { margin: 0; color: var(--muted); font-size: 14px; }
    .block { display: grid; gap: 10px; max-width: 640px; }
    .block h2 label { font: inherit; }
    textarea { width: 100%; box-sizing: border-box; padding: 12px 14px; font: inherit; border: 1px solid var(--line-strong); border-radius: 10px; background: #fff; resize: vertical; }
    .fb-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .ok { color: var(--green); font-weight: 600; }
    /* Phones: the six screens as rows between hairlines (name, the question it answers, a chevron), the whole row a link;
       the longer description is on the screen itself. */
    @media (max-width: 560px) {
      h1 { font-size: 28px; }
      h2 { font-size: 20px; }
      .lede { font-size: 16px; }
      .cards { gap: 0; border-top: 1px solid var(--line); }
      .cards a { position: relative; gap: 2px; min-height: 56px; padding: 12px 28px 12px 0; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; background: none; }
      .cards a:hover { background: none; }
      .cards a::after { content: '›'; position: absolute; right: 4px; top: 50%; transform: translateY(-50%); font-size: 22px; color: var(--muted); }
      .cards b { order: -1; font-size: 16px; }
      .cards i { font-size: 13px; }
      .cards span { display: none; }
      .box input, .box button { min-height: 48px; }
      .box input { width: 0; }
      .box button { flex: none; padding: 0 16px; }
    }
  `
})
export class EmpresasComponent {
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);
  readonly contact = PRIVACY_CONTACT;
  readonly query = signal('');
  readonly text = signal('');
  readonly sent = signal(false);

  constructor() { this.analytics.event('view', { path: '/empresas' }); }

  search(event: Event): void {
    event.preventDefault();
    const q = this.query().trim();
    void this.router.navigate(['/procurar'], { queryParams: q ? { q } : {} });
  }

  send(): void {
    const t = this.text().trim();
    if (!t) return;
    this.analytics.feedback('/empresas', t);
    this.analytics.event('feedback', { path: '/empresas' });
    this.text.set('');
    this.sent.set(true);
  }
}
