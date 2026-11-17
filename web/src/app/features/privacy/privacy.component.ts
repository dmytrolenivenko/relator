import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PRIVACY_CONTACT } from './privacy.contact';

/**
 * Privacidade: what the site counts, why, for how long, and how to ask for a page to be removed (docs/dinheiro/build-spec.md §12).
 * Static text: it must match what core/site/analytics.service.ts and the Worker really do.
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

    <details class="sec" [open]="!phone">
      <summary><h2>O que contamos, e para quê</h2></summary>
      <p>Para saber que páginas são úteis, contamos acontecimentos simples. De cada um guardamos apenas:</p>
      <ul>
        <li>o nome do acontecimento: <i>view</i> (página vista), <i>search</i> (pesquisa), <i>download</i> (ficheiro descarregado: JSON ou CSV), <i>feedback</i> (mensagem enviada) ou <i>claim</i> (clique em «É a sua empresa?»);</li>
        <li>o caminho da página (por exemplo, <code>/entidade/…</code>);</li>
        <li>o dia (sem hora).</li>
      </ul>
      <p>Não guardamos o endereço IP, o agente de utilizador, a página de onde veio, nenhum identificador de visitante ou de sessão, nem nada que ligue duas visitas.
        Não escrevemos nada no seu navegador para isto: sem cookies, sem armazenamento local.</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Pesquisas</h2></summary>
      <p>O texto que escreve na pesquisa nunca é guardado. Contamos apenas, por dia, o NIF da página encontrada ou «(sem resultado)».</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Mensagens («Que informação lhe falta?»)</h2></summary>
      <p>A mensagem tem no máximo 500 caracteres e não tem campo de e-mail. Antes de ser guardada, retiramos automaticamente e-mails, números de telefone e números de 9 dígitos.
        Fica guardada só com o caminho da página e o dia. Por favor, não escreva dados pessoais.</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Quanto tempo guardamos</h2></summary>
      <p>Os registos de acontecimentos e as mensagens são guardados até 90 dias e depois apagados. Ficam apenas totais diários, sem nada que identifique alguém.</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Fundamento legal</h2></summary>
      <p>Interesse legítimo (artigo 6.º, n.º 1, alínea f, do RGPD) em saber como o site é usado e em melhorá-lo. Nas mensagens, o fundamento é a própria submissão do visitante.</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Quem trata os dados</h2></summary>
      <p>O site e a contagem funcionam na Cloudflare, que atua como subcontratante, com acordo de tratamento de dados (DPA).
        Como rede de distribuição de páginas (CDN), a Cloudflare continua a tratar tecnicamente os endereços IP para entregar as páginas; nós não os recebemos nem os guardamos.</p>
      <p>Responsável pelo tratamento e contacto: <a [href]="'mailto:' + contact">{{ contact }}</a>.</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Os seus direitos</h2></summary>
      <p>Pode pedir acesso, apagamento ou opor-se ao tratamento. Escreva para <a [href]="'mailto:' + contact">{{ contact }}</a> e indique a página em causa.
        Como não guardamos nada que o identifique, pode ser preciso indicar o caminho da página e o dia para localizarmos o registo.</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Páginas de empresas e organismos</h2></summary>
      <p>Os dados vêm do Portal BASE, onde são públicos. Pode pedir a remoção de uma página: escreva-nos em <a [href]="'mailto:' + contact">{{ contact }}</a>.</p>
    </details>

    <details class="sec" [open]="!phone">
      <summary><h2>Seguir</h2></summary>
      <p>A lista de empresas que segue fica só no seu navegador (armazenamento local) e só é escrita quando clica em «Seguir». Nunca é enviada para nós.</p>
    </details>
    <details class="sec" [open]="!phone">
      <summary><h2>Vota tu</h2></summary>
      <p>O Vota tu guarda só no seu navegador a última jogada de cada jogo (a «caderneta»), o seu registo de votos (as leis a que respondeu, a sua resposta e como votou cada partido), o dia da última resposta no cartão da página inicial e, se o indicar, o seu círculo eleitoral. É escrito quando dá uma resposta ou escolhe o círculo, e nunca é enviado para nós; pode apagá-lo em <a routerLink="/vota-tu/registo">«O meu registo»</a> ou ao limpar os dados do site. Para contar quantos jogos começam e acabam, enviamos apenas o nome do jogo e o passo, nunca uma resposta, um partido ou um resultado.</p>
    </details>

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
    /* PC: every section open, its heading plain text. Phones: each section is a row (title + chevron) that opens on a light band. */
    .sec > summary { display: block; list-style: none; pointer-events: none; }
    .sec > summary::-webkit-details-marker { display: none; }
    @media (max-width: 560px) {
      :host { gap: 16px; }
      h1 { font-size: 28px; }
      .lead { font-size: 16px; }
      .sec { margin: 0 -16px; border-bottom: 1px solid var(--line); }
      .sec:first-of-type { border-top: 1px solid var(--line); margin-top: 4px; }
      .lead + .sec { margin-top: 4px; }
      :host > .sec + .sec { margin-top: -16px; }
      .sec > summary { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 8px 16px; pointer-events: auto; cursor: pointer; }
      .sec > summary h2 { flex: 1; margin: 0; font-size: 16px; }
      .sec > summary::after { content: ''; flex: none; width: 7px; height: 7px; margin-bottom: 3px; border: solid var(--muted); border-width: 0 2px 2px 0; transform: rotate(45deg); transition: transform .15s; }
      .sec[open] > summary::after { transform: translateY(3px) rotate(-135deg); }
      .sec[open] { background: var(--band); }
      .sec[open] > :not(summary) { margin-left: 16px; margin-right: 16px; }
      .sec[open] > :last-child { padding-bottom: 12px; }
    }
  `
})
export class PrivacyComponent {
  /** Phones: the sections start closed (an accordion); a PC shows them all, as before. */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly contact = PRIVACY_CONTACT;
}
