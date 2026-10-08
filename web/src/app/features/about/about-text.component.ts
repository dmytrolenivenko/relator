import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** "Sobre" tab: who runs the site, what it does with data and with the reader. Static text, no data. */
@Component({
  selector: 'vp-about-text',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header>
      <h1>Sobre o Relator.pt</h1>
      <p class="lede">O Relator.pt mostra partidos, deputados e votações da Assembleia da República e os partidos registados
         no Tribunal Constitucional, a partir dos ficheiros oficiais. Cada número tem a sua fonte.</p>
    </header>

    <div class="band">
      <p><b>Relator.pt é um projeto independente, sem ligação a partidos, à Assembleia da República, ao Tribunal Constitucional
         ou a qualquer outra entidade.</b></p>
      <p>Não é uma recomendação de voto.</p>
    </div>

    <section>
      <h2>Como tratamos os dados</h2>
      <ul>
        <li>Os ficheiros são descarregados todos os dias dos sites oficiais, por um programa. Nenhum dado é escrito à mão.</li>
        <li>Antes de publicar, o programa verifica cada ficheiro. Se um ficheiro oficial não puder ser lido por inteiro, nada é publicado:
            o site continua com os dados anteriores e mostra a data em que foram verificados.</li>
        <li>Se um valor mudar, face à versão anterior do ficheiro oficial, mais do que os limites que o programa verifica (por exemplo, uma votação que deixa de
            estar no ficheiro, ou uma contagem que desce para menos de metade), é publicado tal como o ficheiro o dá, com uma nota que indica o valor anterior.</li>
        <li>Guardamos uma cópia inalterada de cada ficheiro oficial num arquivo. Quando disponível, o botão
            <span class="chip">fonte</span> tem a ligação para essa cópia.</li>
        <li>Nenhum valor, título ou resumo é gerado por inteligência artificial.</li>
      </ul>
      <p><a routerLink="/sobre" fragment="como-funciona">Como funciona, passo a passo</a></p>
    </section>

    <section>
      <h2>Onde as escolhas são nossas</h2>
      <p>Algumas coisas não vêm dos ficheiros oficiais: são decisões do Relator.pt. Cada uma está escrita ao lado do valor.</p>
      <ul>
        <li>As cores dos partidos no hemiciclo são indicativas, escolhidas por nós para distinguir os partidos.</li>
        <li>A pontuação do Vota tu segue uma regra nossa, que aparece no botão <span class="chip">fonte</span> dos resultados.</li>
        <li>As contagens (lugares, votações, quantas vezes dois partidos votaram no mesmo sentido) seguem regras escritas.
            Cada regra aparece no botão <span class="chip">fonte</span> do número.</li>
      </ul>
    </section>

    <section>
      <h2>Privacidade</h2>
      <ul>
        <li>O site não usa cookies e não mede visitas. No teu navegador fica guardado só o último círculo eleitoral que escolheste na página inicial.</li>
        <li>A ligação para partilhar o Vota tu contém só as tuas respostas e as opções que escolheste, sem dados pessoais.
            Quem abrir a ligação vê essas respostas.</li>
        <li>As letras do site são servidas pelo próprio site, não por um serviço externo.</li>
        <li>O site está alojado na Cloudflare, que regista dados técnicos dos pedidos, como em qualquer site.
            <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener">Política de privacidade da Cloudflare ↗</a></li>
      </ul>
    </section>

    <section>
      <h2>Erros e contacto</h2>
      <p>Se encontrares um erro, escreve para <a href="mailto:contacto@relator.pt">contacto&#64;relator.pt</a> com a ligação da página.</p>
      <p>Se o erro estiver no ficheiro oficial, pode ser comunicado à entidade que o publica. O site mostra sempre o que o ficheiro oficial diz.</p>
    </section>

    <section>
      <h2>Licenças</h2>
      <ul>
        <li>Dados da Assembleia da República:
            "Os dados podem ser livremente reutilizados por qualquer instituição ou pessoa para a criação de novos conteúdos,
            devendo apenas ser mencionada a fonte (Assembleia da República)"
            · <a href="https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx" target="_blank" rel="noopener">ver na página oficial ↗</a></li>
        <li>Lista de partidos do Tribunal Constitucional e glossário da Assembleia da República: a página oficial não indica licença.</li>
        <li>Tipo de letra Schibsted Grotesk: <a href="/fonts/OFL.txt" target="_blank" rel="noopener">SIL Open Font License</a>.</li>
      </ul>
    </section>
  `,
  styles: `
    :host { display: grid; gap: 28px; max-width: 720px; }
    h1 { margin: 0 0 12px; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    h2 { margin: 0 0 10px; padding-top: 20px; border-top: 1px solid var(--line); font-size: clamp(22px, 3vw, 28px); font-weight: 600; letter-spacing: -.01em; }
    p { margin: 0 0 8px; }
    .lede { margin: 0; font-size: 17px; color: var(--muted); }
    .band { padding: 18px 20px; background: var(--band); border-radius: var(--radius); }
    .band p:last-child { margin: 0; color: var(--muted); }
    ul { margin: 0 0 8px; padding-left: 20px; display: grid; gap: 6px; }
    /* Looks like the source button next to every value */
    .chip { font-weight: 600; font-size: .9em; color: var(--green); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
  `
})
export class AboutTextComponent {}
