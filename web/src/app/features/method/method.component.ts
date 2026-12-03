import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ORG_TYPES, ORG_TYPE_RULE } from '../../core/site/org-types';
import { AREA_THEME, THEMES, THEME_RULE, ThemeKey } from '../../core/site/themes';
import { AREA_SHORT } from '../financas/fin-format';

/**
 * "Método" tab of Sobre: when each source is read, the main counting rules, what the data cannot say, the AI rules and the
 * errors we found in our own work. Static text, no data: it must match tools/run.mjs, deploy-prod.yml and the rules in tools/lib
 * (each rule's full text is in the receipt of every value it produced). Errors come from docs/auditoria.md and the M0a fix.
 */
@Component({
  selector: 'vp-method',
  standalone: true,
  imports: [RouterLink],
  template: `
    <p class="lede">Quando lemos cada fonte, como contamos, o que os dados não dizem e os erros que já corrigimos.</p>

    <section>
      <h2>Quando atualizamos</h2>
      <table class="cad">
        <thead><tr><th scope="col">O quê</th><th scope="col">Fonte oficial</th><th scope="col">Lemos</th></tr></thead>
        <tbody>
          <tr><td>Partidos, deputados, votações, iniciativas, audições</td><td>Assembleia da República</td><td>todos os dias</td></tr>
          <tr><td>Partidos registados</td><td>Tribunal Constitucional</td><td>todos os dias</td></tr>
          <tr><td>Orçamento e a sua execução</td><td>Entidade Orçamental, Eurostat</td><td>todos os dias <span class="muted">(a execução sai uma vez por mês)</span></td></tr>
          <tr><td>Concursos abertos</td><td>IMPIC · Portal BASE (anúncios)</td><td>todos os dias</td></tr>
          <tr><td>Contratos, empresas e organismos, mercados, concorrência</td><td>IMPIC · Portal BASE, DGAEP · SIOE, CNE</td><td>uma vez por semana, à segunda-feira</td></tr>
          <tr><td>Fundos europeus</td><td>Recuperar Portugal (PRR), AD&amp;C (PT2030)</td><td>uma vez por semana, à segunda-feira</td></tr>
          <tr><td>Registo de transparência da UE</td><td>Comissão Europeia</td><td>todos os dias</td></tr>
        </tbody>
      </table>
      <p class="muted">O programa corre todas as manhãs. Se um ficheiro não puder ser lido por inteiro, o que depende dele fica como estava.
        Cada valor mostra, no botão <span class="chip">fonte</span>, a data em que o ficheiro foi verificado.
        <a routerLink="/sobre" fragment="fontes">Todos os ficheiros ›</a></p>
    </section>

    <section>
      <h2>Como contamos</h2>
      <p>As regras principais. O texto completo de cada uma está no botão <span class="chip">fonte</span> do valor que produziu.</p>
      <div class="rules">
        <details>
          <summary>Ligações entre fontes</summary>
          <p>Só por um código oficial: NIF, número da iniciativa, código da comissão. Nunca por semelhança de nomes.</p>
        </details>
        <details>
          <summary>A posição de um partido numa votação</summary>
          <p>A coluna da linha oficial onde a sigla aparece sem número. Uma sigla sem número em duas colunas fica «em mais de uma coluna».
            <a routerLink="/sobre" fragment="como-funciona">Exemplo ›</a></p>
        </details>
        <details>
          <summary>O tema de uma votação</summary>
          <p>A comissão que o Parlamento marcou como competente, na data da votação, com o nome oficial. Sem comissão marcada: «Nenhuma comissão marcada como competente».</p>
        </details>
        <details>
          <summary>A etapa de uma iniciativa (Percurso)</summary>
          <p>Cada um dos cerca de 70 nomes oficiais de fase pertence a uma etapa, pelo nome exato. Um nome novo aparece com o nome oficial e sem etapa, até haver regra.</p>
          <p>As votações na comissão aparecem na fase onde o ficheiro as regista, com o nome da comissão. Não contam nas votações, no Vota tu nem nas percentagens dos partidos.</p>
        </details>
        <details>
          <summary>Um contrato</summary>
          <p>Conta uma vez, mesmo que o ficheiro o repita. O valor é o preço contratual; as modificações publicadas aparecem à parte.</p>
        </details>
        <details>
          <summary>A categoria de um contrato</summary>
          <p>A divisão do código CPV oficial do contrato (os dois primeiros dígitos), com o nome oficial.</p>
        </details>
        <details>
          <summary>O ministério de um comprador</summary>
          <p>A coluna «Ministério/Secretaria Regional» do SIOE, ligada pelo NIF, escrita como o SIOE a escreve. Municípios e organismos sem ministério indicado ficam de fora.</p>
        </details>
        <details>
          <summary>Fundos europeus</summary>
          <p>Só o beneficiário final: o ficheiro do PRR repete cada euro no intermediário.</p>
        </details>
        <details>
          <summary>As cores dos temas</summary>
          <p>{{ themeRule }}</p>
          <ul class="themes">
            @for (t of themes; track t.key) {
              <li><i [style.background]="t.color"></i><b>{{ t.label }}</b> · {{ areasOf(t.key) }}</li>
            }
          </ul>
        </details>
        <details>
          <summary>As cores dos tipos de organização</summary>
          <p>{{ orgTypeRule }}</p>
          <ul class="themes">
            @for (t of orgTypes; track t.key) { <li><i [style.background]="t.color"></i><b>{{ t.label }}</b></li> }
          </ul>
        </details>
        <details>
          <summary>Pessoas</summary>
          <p>Contratos e fundos de pessoas singulares contam nos totais, numa linha própria, e nunca são nomeados.</p>
        </details>
      </div>
    </section>

    <section>
      <h2>O que os dados não dizem</h2>
      <ul class="limits">
        <li><b>Como votou cada deputado.</b> O ficheiro dá a posição do partido; um deputado só é nomeado quando vota de outra forma.</li>
        <li><b>Porque se votou assim.</b> Um voto não traz a razão.</li>
        <li><b>Legislaturas anteriores.</b> Só a atual, a XVII.</li>
        <li><b>Contratos desta semana.</b> O Portal BASE publica-os depois de assinados: em 2025, metade chegou em 9 dias e mais de um terço depois de 20.</li>
        <li><b>Quem foi convidado para um concurso.</b> O ficheiro indica as entidades «indicadas como concorrentes», não os convites.</li>
        <li><b>Como acabou um concurso.</b> Os anúncios não o dizem.</li>
        <li><b>Quanto vale cada proposta de alteração ao Orçamento.</b> O ficheiro não tem montantes.</li>
        <li><b>O tamanho das empresas.</b> Nenhum ficheiro oficial aberto o indica.</li>
        <li><b>Que organização é cada nome nas audições.</b> Os nomes vêm em texto livre; não os ligamos a um NIF.</li>
        <li><b>Quem se reuniu com quem.</b> As listas de reuniões da Lei 5-A/2026 ainda não foram publicadas.
          <a routerLink="/lei-do-lobby">O calendário da lei ›</a></li>
      </ul>
    </section>

    <section>
      <h2>Inteligência artificial</h2>
      <p class="band"><b>A IA é usada num só sítio: os textos que explicam as iniciativas do Parlamento (leis, resoluções, deliberações) em linguagem simples. Nenhum número, voto, tema ou título oficial do site é feito por IA.</b></p>
      <p>Como funciona:</p>
      <ul>
        <li>Cada iniciativa com texto publicado recebe um título simples, um texto curto e uma explicação em seis partes: hoje, o que mudaria, quem seria afetado,
            porquê (segundo quem propõe), quando e, por fim, um exemplo na prática. Não há explicações de votações, debates nem audições.</li>
        <li>Quem escreve: o Gemini 3.5 Flash-Lite (Google) lê o PDF oficial e escreve; um segundo pedido compara o texto com o original e pede correções.
            As leis dos jogos do Vota tu também são escritas com o Claude Sonnet (Anthropic), e essa versão é a que aparece. Cada explicação diz qual o modelo que a fez.</li>
        <li>Verificação em código antes de publicar: o tamanho tem limites e as contas do exemplo são refeitas; um número do exemplo que não está na explicação faz recusar o exemplo.
            Se a verificação falhar, não há explicação e fica o título oficial.</li>
        <li>Corre antes da publicação, não enquanto lês. As leis mais recentes podem ainda não ter explicação: nesse caso vês só o título oficial.</li>
        <li>A explicação aparece com a marca ✦ «Explicado com IA» e a nota «Pode conter erros. Só o texto oficial faz fé.» Nas listas, o título simples tem a mesma marca
            e o título oficial fica a um toque. Os resumos antigos, com a página do texto oficial em cada frase, continuam fechados por baixo, onde existem.</li>
        <li>Nunca preenche um dado que a fonte não dá, nem avalia ou ordena partidos.</li>
      </ul>
    </section>

    <section>
      <h2>Erros que encontrámos e corrigimos</h2>
      <table class="errs">
        <thead><tr><th scope="col">Quando</th><th scope="col">O erro</th><th scope="col">A correção</th></tr></thead>
        <tbody>
          <tr><td>out 2026</td><td>Os totais de contratos contavam duas vezes os contratos que o ficheiro do Portal BASE repete (mesmo número, mesmo preço).</td><td>Cada contrato conta uma vez.</td></tr>
          <tr><td>set 2026</td><td>Uma votação marcada «unânime» no ficheiro escondia o voto contra do PSD que a linha oficial mostra.</td><td>As duas coisas aparecem como o ficheiro as dá, com um aviso; a votação fica fora do Vota tu.</td></tr>
          <tr><td>set 2026</td><td>21 votações de textos de substituição apareciam com o título da iniciativa original.</td><td>A descrição oficial de cada votação aparece debaixo do título.</td></tr>
          <tr><td>set 2026</td><td>4 votações eram chamadas «divididas», mas a linha só punha uma sigla em duas colunas.</td><td>Passaram a «em mais de uma coluna».</td></tr>
          <tr><td>set 2026</td><td>Uma votação registada sob duas iniciativas contava duas vezes.</td><td>Conta uma vez.</td></tr>
          <tr><td>set 2026</td><td>Seis definições do glossário estavam cortadas ou mal copiadas.</td><td>São copiadas por inteiro.</td></tr>
        </tbody>
      </table>
      <p class="muted">Encontraste outro? Escreve para <a href="mailto:contacto@relator.pt">contacto&#64;relator.pt</a> com a ligação da página.</p>
    </section>
  `,
  styles: `
    :host { display: grid; gap: 32px; }
    h2 { margin: 0 0 12px; padding-bottom: 10px; border-bottom: 1px solid var(--line-strong); font-size: clamp(22px, 3vw, 28px); font-weight: 600; letter-spacing: -.01em; }
    p, li { max-width: 70ch; }
    p { margin: 0 0 8px; }
    .lede { margin: 0; font-size: 17px; color: var(--muted); }
    .muted { color: var(--muted); font-size: 14.5px; }
    .band { padding: 12px 16px; background: var(--band); border-radius: var(--radius); }
    ul { margin: 0 0 8px; padding-left: 20px; display: grid; gap: 6px; }
    .limits b { font-weight: 600; }
    /* Looks like the source button next to every value */
    .chip { font-weight: 600; font-size: .9em; color: var(--green); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }

    table { width: 100%; border-collapse: collapse; font-size: 14.5px; margin-bottom: 10px; }
    th { text-align: left; font-size: 13px; font-weight: 600; color: var(--muted); padding: 0 12px 6px 0; border-bottom: 1px solid var(--line-strong); }
    td { padding: 8px 12px 8px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
    .cad td:last-child { white-space: nowrap; }
    .errs td:first-child { white-space: nowrap; color: var(--muted); }

    /* One row per rule: the question, the answer behind a click */
    .rules { display: grid; border-top: 1px solid var(--line); }
    .rules details { border-bottom: 1px solid var(--line); }
    .rules summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; font-weight: 600; }
    .rules details[open] summary { color: var(--green); }
    .rules details p { margin: 0 0 12px; color: var(--muted); font-size: 15px; }
    .themes { list-style: none; padding: 0; margin: 0 0 12px; font-size: 15px; color: var(--muted); }
    .themes li { display: flex; align-items: baseline; gap: 8px; }
    .themes i { flex: none; width: 10px; height: 10px; border-radius: 3px; }
    .themes b { font-weight: 600; color: var(--ink); }

    /* Phones: each table row stacks its cells, the first one as the row's title */
    @media (max-width: 560px) {
      thead { display: none; }
      tr { display: grid; padding: 8px 0; border-bottom: 1px solid var(--line); }
      td { padding: 0; border: 0; }
      td:first-child { font-weight: 600; }
      .cad td:last-child { white-space: normal; color: var(--muted); }
    }
  `
})
export class MethodComponent {
  readonly themes = THEMES;
  readonly themeRule = THEME_RULE;
  readonly orgTypes = ORG_TYPES;
  readonly orgTypeRule = ORG_TYPE_RULE;
  /** "Saúde, Proteção social": the budget areas of a theme, by their short names. */
  areasOf(key: ThemeKey): string {
    return Object.entries(AREA_THEME).filter(([, a]) => a.theme === key).map(([code]) => AREA_SHORT[code] ?? code).join(', ');
  }
}
