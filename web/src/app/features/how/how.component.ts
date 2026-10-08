import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** "Como funciona": what the site does with the official files, in plain words. Static text, no data. */
@Component({
  selector: 'vp-how',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="intro">
      <h1>Como funciona</h1>
      <p class="lede">O Relator.pt mostra o que os partidos fizeram no Parlamento: como votaram, o que propuseram, quem são os seus deputados.
         Não é uma recomendação de voto. É uma contagem de registos públicos.</p>
      <span class="rule">Cada número do site pode ser seguido até um ficheiro oficial.</span>
      <p class="jump"><a routerLink="/sobre" fragment="fontes">Ver os ficheiros oficiais →</a></p>
    </section>

    <section>
      <h2 class="eyebrow">Do ficheiro oficial ao teu ecrã</h2>
      <ol class="chain">
        <li class="step">
          <span class="dot">1</span>
          <div class="body">
            <span class="who">Fontes oficiais</span>
            <h3>A Assembleia da República e o Tribunal Constitucional publicam os registos</h3>
            <p>Todos os dados vêm de duas entidades públicas. Ninguém os escreve à mão.</p>
            <ul class="chips">
              <li>Parlamento: quem tem lugar</li>
              <li>Parlamento: comissões e líderes</li>
              <li>Parlamento: cada iniciativa e votação</li>
              <li>Parlamento: biografias dos deputados</li>
              <li>Parlamento: atividade dos deputados</li>
              <li>Parlamento: perguntas e requerimentos</li>
              <li>Parlamento: glossário</li>
              <li>Tribunal Constitucional: lista de partidos</li>
            </ul>
            <details>
              <summary>Onde, exatamente</summary>
              <ul>
                <li><a href="https://www.parlamento.pt/Cidadania/Paginas/dadosabertos.aspx" target="_blank" rel="noopener">Assembleia da República · Dados Abertos ↗</a></li>
                <li><a href="https://www.parlamento.pt/Paginas/Glossario.aspx" target="_blank" rel="noopener">Assembleia da República · Glossário ↗</a></li>
                <li><a href="https://www.tribunalconstitucional.pt/tc/partidos.html" target="_blank" rel="noopener">Tribunal Constitucional · Lista de Partidos ↗</a>, com os símbolos de cada partido</li>
              </ul>
            </details>
          </div>
        </li>

        <li class="step">
          <span class="dot">2</span>
          <div class="body">
            <span class="who">Os nossos scripts</span>
            <h3>Descarregar e guardar uma cópia intacta</h3>
            <p>Um pequeno programa descarrega cada ficheiro e guarda uma cópia exata. Calcula também a <b>impressão digital</b> do ficheiro:
               um código curto calculado a partir de todo o conteúdo. Basta mudar uma letra para a impressão digital mudar por completo.</p>
            <details>
              <summary>Porque é que isto importa</summary>
              <p>A impressão digital é publicada com o site. Qualquer pessoa pode calcular a impressão digital de um ficheiro e compará-la;
                 o ficheiro oficial de hoje pode ser uma versão mais recente. O programa encontra sozinho a legislatura atual, por isso ninguém a escolhe à mão.</p>
            </details>
          </div>
        </li>

        <li class="step">
          <span class="dot">3</span>
          <div class="body">
            <span class="who">Os nossos scripts</span>
            <h3>Ler: copiar e contar, com regras escritas</h3>
            <p>O programa lê os ficheiros, <b>copia</b> texto palavra por palavra (títulos, nomes, definições)
               e <b>conta</b> (lugares, votações, quantas vezes dois partidos votaram no mesmo sentido).
               Quando escolhe, junta ou deixa de fora registos (por exemplo, o tema de uma votação ou registos vazios), segue uma regra escrita.</p>
            <details>
              <summary>E quando algo não bate certo?</summary>
              <p>Se o formato oficial mudar e o programa não conseguir ler um ficheiro por inteiro, para com um erro e nada é publicado. Não adivinha.
                 Se um valor mudar, face à versão anterior do ficheiro oficial, mais do que os limites que o programa verifica, é publicado tal como o ficheiro o dá, com uma nota que indica o valor anterior.
                 Cada regra de contagem está escrita numa frase simples, e essa frase aparece no site ao lado do resultado.</p>
            </details>
          </div>
        </li>

        <li class="step">
          <span class="dot">4</span>
          <div class="body">
            <span class="who">Os nossos scripts</span>
            <h3>Cada valor leva a sua fonte</h3>
            <p>Cada nome, número e data é guardado com a sua fonte: de que ficheiro oficial veio, de que parte desse ficheiro,
               e a regra usada, se foi contado.</p>
          </div>
        </li>
      </ol>

      <p class="boundary">Os passos 2 a 4 correm do nosso lado, antes de o site ser publicado. O site não altera os dados enquanto navegas;
         as contas feitas no navegador (como a pontuação do Vota tu) têm a regra no botão fonte.</p>

      <ol class="chain" start="5">
        <li class="step">
          <span class="dot">5</span>
          <div class="body">
            <span class="who">O site</span>
            <h3>O que vês</h3>
            <ul class="chips links">
              <li><a routerLink="/">Partidos e lugares</a></li>
              <li><a routerLink="/deputados">Deputados</a></li>
              <li><a routerLink="/vota-tu">Vota tu</a></li>
              <li><a routerLink="/votacoes">Todas as votações</a></li>
              <li><a routerLink="/sobre" fragment="fontes">Fontes</a></li>
            </ul>
            <p>Ao lado de cada valor há um pequeno botão <span class="chip">fonte</span>. As palavras parlamentares têm um sublinhado
               pontilhado: ao tocar numa, vês a definição do próprio Parlamento, copiada palavra por palavra.</p>
          </div>
        </li>

        <li class="step you">
          <span class="dot">6</span>
          <div class="body">
            <span class="who">Tu</span>
            <h3>Confirma tu mesmo</h3>
            <p>Toca em <span class="chip">fonte</span> e vês de onde vem o valor:</p>
            <ul class="plain">
              <li>o ficheiro oficial e a parte exata de onde veio o valor</li>
              <li>a regra, se o valor foi contado (por exemplo, no total de lugares: «Soma dos deputados com situação atual "Efetivo…" (DepSituacao em vigor na data de geração) de todos os partidos.»)</li>
              <li>uma ligação para ver o mesmo valor no site oficial</li>
              <li>a impressão digital do ficheiro, a data em que foi verificado e, quando existe, a ligação para a nossa cópia</li>
            </ul>
            <p class="muted">No separador <a routerLink="/sobre" fragment="fontes">Fontes</a> estão todos os ficheiros e os passos para confirmar a impressão digital.</p>
          </div>
        </li>
      </ol>
    </section>

    <section class="card">
      <h2>Seguir uma votação</h2>
      <p>Quando há linha de votação, o Parlamento publica-a como texto. Exemplo encurtado da votação 172249
         (<a href="https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=315422" target="_blank" rel="noopener">Proposta de Lei 20/XVII ↗</a>):
         a linha original tem também "3-PS" e oito nomes de deputados, aqui substituídos por "Deputado A (PSD)".</p>
      <div class="ex">
        <div>
          <span class="lab">1 · Linha oficial (encurtada)</span>
          <pre>A Favor: 5-PSD, L, PCP, BE, PAN, JPP, Deputado A (PSD)
Contra:PSD, IL, CDS-PP
Abstenção:CH, PS</pre>
        </div>
        <div>
          <span class="lab">2 · O voto de cada partido</span>
          <table>
            <tr><td>PSD, IL, CDS-PP</td><td><span class="pos c">contra</span></td></tr>
            <tr><td>L, PCP, BE, PAN, JPP</td><td><span class="pos f">a favor</span></td></tr>
            <tr><td>CH, PS</td><td><span class="pos a">abstenção</span></td></tr>
          </table>
          <p class="note">Regra do site (o ficheiro não tem legenda): "5-PSD" = 5 deputados do PSD estão nessa coluna; a posição do partido é a coluna onde a sigla aparece sem número: contra.</p>
        </div>
        <div>
          <span class="lab">3 · Vota tu</span>
          <p class="note">Vês o título oficial da iniciativa e respondes Concordo, Abstenho-me ou Discordo. Depois aparecem os votos de cada partido, como estão na linha oficial.
             Mesma posição = 2 pontos, abstenção de um lado e a favor ou contra do outro = 1, a favor de um lado e contra do outro = 0. A concordância com cada partido são os pontos dele sobre o máximo possível.</p>
        </div>
      </div>
    </section>

    <section>
      <h2 class="eyebrow">O que o site nunca faz</h2>
      <div class="never">
        <div><b>Dados escritos à mão</b>Cada valor vem de um ficheiro oficial, através de um programa, com a sua fonte.</div>
        <div><b>Inteligência artificial</b>Nenhum valor é gerado, resumido ou adivinhado por IA.</div>
        <div><b>Opiniões</b>Os partidos não são avaliados nem rotulados. O tema de cada iniciativa é a comissão que o próprio Parlamento marcou como competente.</div>
        <div><b>Preencher lacunas</b>Quando a fonte não diz algo, o site di-lo ("a fonte não indica" ou "—").</div>
      </div>
    </section>
  `,
  styles: `
    :host { display: grid; gap: 32px; }
    h1 { margin: 0 0 12px; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    h2 { margin: 0 0 10px; font-size: clamp(22px, 3vw, 28px); font-weight: 600; letter-spacing: -.01em; }
    h3 { margin: 0 0 4px; font-size: 18px; font-weight: 600; }
    p { margin: 0 0 8px; max-width: 64ch; }
    .lede { font-size: 17px; color: var(--muted); }
    .rule { display: inline-block; margin-top: 6px; padding: 6px 12px; border-left: 3px solid var(--green); border-radius: 0 4px 4px 0; background: var(--green-soft); color: var(--ink); font-weight: 600; font-size: 14.5px; }
    .eyebrow { font-size: 22px; font-weight: 600; color: var(--ink); margin: 0 0 16px; }
    .muted { color: var(--muted); font-size: 14.5px; }
    .jump { margin: 14px 0 0; font-size: 14.5px; }
    /* Looks like the source button next to every value */
    .chip { font-weight: 600; font-size: .9em; color: var(--green); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }

    /* The chain: a numbered dot per step, joined by a thin rail. */
    .chain { list-style: none; margin: 0; padding: 0; display: grid; }
    .step { position: relative; display: grid; grid-template-columns: 40px 1fr; gap: 16px; padding-bottom: 24px; }
    .step::before { content: ""; position: absolute; left: 19px; top: 40px; bottom: 0; width: 2px; background: var(--line); }
    .step:last-child::before { display: none; }
    .dot { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); border: 2px solid var(--green); color: var(--green); font-weight: 600; font-size: 17px; position: relative; }
    .you .dot { background: var(--green); color: var(--surface); }
    .body { min-width: 0; padding-top: 6px; }
    .who { display: block; font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin-bottom: 2px; }
    .chips { list-style: none; margin: 6px 0 10px; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
    .chips li { font-size: 13.5px; padding: 3px 10px; border-radius: 4px; background: var(--band); border: 1px solid var(--line); }
    .chips.links li { padding: 0; }
    .chips.links li { background: var(--surface); border-color: var(--line-strong); }
    .chips.links a { display: flex; align-items: center; min-height: 36px; padding: 0 12px; color: var(--ink); font-weight: 600; text-decoration: none; }
    .chips.links li:hover { border-color: var(--green); }
    details { font-size: 14.5px; color: var(--muted); }
    summary { cursor: pointer; color: var(--green); font-weight: 600; width: fit-content; padding: 4px 0; }
    details[open] summary { margin-bottom: 6px; }
    details ul, .plain { margin: 0 0 8px; padding-left: 18px; display: grid; gap: 4px; }
    .boundary { margin: 0 0 24px 56px; padding: 10px 14px; background: var(--band); border-left: 3px solid var(--line-strong); border-radius: 0 6px 6px 0; font-size: 14px; color: var(--muted); }
    @media (max-width: 480px) { .boundary { margin-left: 0; } }

    /* Worked example */
    .card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px; }
    .ex { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; align-items: start; margin-top: 8px; }
    .ex > div { min-width: 0; background: var(--band); border-radius: 8px; padding: 12px 14px; }
    .lab { display: block; font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 6px; }
    pre { margin: 0; font: 500 12.5px/1.6 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; }
    table { border-collapse: collapse; width: 100%; font-size: 14px; }
    td { padding: 4px 0; border-bottom: 1px solid var(--line); }
    td + td { text-align: right; font-variant-numeric: tabular-nums; }
    .pos { display: inline-block; font-size: 12.5px; font-weight: 600; padding: 1px 8px; border-radius: 4px; color: var(--surface); }
    .pos.f { background: var(--pos-f); }
    .pos.c { background: var(--pos-c); }
    .pos.a { background: var(--pos-a); color: var(--ink); }
    .note { font-size: 14px; color: var(--muted); margin: 8px 0 0; }
    .ex > div:last-child .note { margin-top: 0; }

    .never { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 12px; }
    .never div { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 12px 14px; font-size: 15px; min-width: 0; }
    .never b { display: block; margin-bottom: 2px; color: var(--ink); font-weight: 600; }
    .never b::before { content: "Nunca: "; color: var(--muted); font-weight: 500; }
  `
})
export class HowComponent {}
