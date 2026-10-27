import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PRIVACY_CONTACT } from './privacy.contact';

/**
 * Privacidade: what the site counts, why, for how long, and how to ask for a page to be removed (docs/build-spec-dinheiro.md §12).
 * Static text: it must match what core/analytics.service.ts and the Worker really do.
 * TODO(owner): retention is stated as "até 90 dias" only. Check D1 / Time Travel restore points (spec §12: possibly up to ~120 days) and
 * Cloudflare's current data location before this goes live; if they keep data longer, say so in the retention paragraph.
 */
@Component({
  selector: 'vp-privacy',
  standalone: true,
  imports: [RouterLink],
  template: `
    <h1>Privacidade</h1>
    <p class="lead">Não usamos cookies; não guardamos o seu IP.</p>

    <section>
      <h2>O que contamos, e para quê</h2>
      <p>Para saber que páginas são úteis, contamos acontecimentos simples. De cada um guardamos apenas:</p>
      <ul>
        <li>o nome do acontecimento: <i>view</i> (página vista), <i>search</i> (pesquisa), <i>download</i> (JSON descarregado), <i>feedback</i> (mensagem enviada) ou <i>claim</i> (clique em «É a sua empresa?»);</li>
        <li>o caminho da página (por exemplo, <code>/entidade/…</code>);</li>
        <li>o dia (sem hora).</li>
      </ul>
      <p>Não guardamos o endereço IP, o agente de utilizador, a página de onde veio, nenhum identificador de visitante ou de sessão, nem nada que ligue duas visitas.
        Não escrevemos nada no seu navegador para isto: sem cookies, sem armazenamento local.</p>
    </section>

    <section>
      <h2>Pesquisas</h2>
      <p>O texto que escreve na pesquisa nunca é guardado. Contamos apenas, por dia, o NIF da página encontrada ou «(sem resultado)».</p>
    </section>

    <section>
      <h2>Mensagens («Que informação lhe falta?»)</h2>
      <p>A mensagem tem no máximo 500 caracteres e não tem campo de e-mail. Antes de ser guardada, retiramos automaticamente e-mails, números de telefone e números de 9 dígitos.
        Fica guardada só com o caminho da página e o dia. Por favor, não escreva dados pessoais.</p>
    </section>

    <section>
      <h2>Quanto tempo guardamos</h2>
      <p>Os registos de acontecimentos e as mensagens são guardados até 90 dias e depois apagados. Ficam apenas totais diários, sem nada que identifique alguém.</p>
    </section>

    <section>
      <h2>Fundamento legal</h2>
      <p>Interesse legítimo (artigo 6.º, n.º 1, alínea f, do RGPD) em saber como o site é usado e em melhorá-lo. Nas mensagens, o fundamento é a própria submissão do visitante.</p>
    </section>

    <section>
      <h2>Quem trata os dados</h2>
      <p>O site e a contagem funcionam na Cloudflare, que atua como subcontratante, com acordo de tratamento de dados (DPA).
        Como rede de distribuição de páginas (CDN), a Cloudflare continua a tratar tecnicamente os endereços IP para entregar as páginas; nós não os recebemos nem os guardamos.</p>
      <p>Responsável pelo tratamento e contacto: <a [href]="'mailto:' + contact">{{ contact }}</a>.</p>
    </section>

    <section>
      <h2>Os seus direitos</h2>
      <p>Pode pedir acesso, apagamento ou opor-se ao tratamento. Escreva para <a [href]="'mailto:' + contact">{{ contact }}</a> e indique a página em causa.
        Como não guardamos nada que o identifique, pode ser preciso indicar o caminho da página e o dia para localizarmos o registo.</p>
    </section>

    <section>
      <h2>Páginas de empresas e organismos</h2>
      <p>Os dados vêm do Portal BASE, onde são públicos. Pode pedir a remoção de uma página: escreva-nos em <a [href]="'mailto:' + contact">{{ contact }}</a>.</p>
    </section>

    <section>
      <h2>Seguir</h2>
      <p>A lista de empresas que segue fica só no seu navegador (armazenamento local) e só é escrita quando clica em «Seguir». Nunca é enviada para nós.</p>
    </section>

    <p class="back"><a routerLink="/">Ir para o início</a></p>
  `,
  styles: `
    :host { display: grid; gap: 20px; max-width: 70ch; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; }
    h2 { margin: 0 0 6px; font-size: 19px; font-weight: 600; }
    p, ul { margin: 0 0 8px; line-height: 1.55; }
    ul { padding-left: 20px; display: grid; gap: 4px; }
    .lead { font-size: 18px; font-weight: 600; }
    code { font-family: var(--mono); font-size: .92em; }
    .back { margin: 8px 0 0; }
  `
})
export class PrivacyComponent {
  readonly contact = PRIVACY_CONTACT;
}
