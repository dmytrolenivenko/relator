import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivityService } from '../../core/activity.service';
import { DeputyActivityService } from '../../core/deputy-activity.service';
import { GlossaryService } from '../../core/glossary/glossary.service';
import { DeputiesService } from '../../core/deputies.service';
import { PartiesService } from '../../core/parties.service';
import { ArchiveService } from '../../core/provenance/archive.service';
import { ProvenanceService } from '../../core/provenance/provenance.service';
import { VotesService } from '../../core/votes.service';

/** "Fontes" tab of Sobre: every official file the current data uses, its fingerprint, and how to check it. */
@Component({
  selector: 'vp-sources',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  template: `
    <section class="intro">
      <h1 class="title">Fontes</h1>
      <p>Estes são os ficheiros oficiais usados no site. Para cada ficheiro guardamos a impressão digital (SHA-256) no momento em que foi descarregado@if (archive.rule()) {,
         e publicamos a cópia exata. Qualquer pessoa pode confirmar que não foi alterada.} @else {.}</p>
    </section>

    @if (loaded()) {
      <ul class="list">
        @for (s of provenance.allSources(); track s.id) {
          <li class="src">
            <h2><a [href]="s.page" target="_blank" rel="noopener">{{ s.name }} ↗</a></h2>
            <dl>
              <dt>Ficheiro</dt><dd><code>{{ s.fileName }}</code> · {{ s.bytes | number:'1.0-0':'pt' }} bytes</dd>
              <dt>Verificado</dt><dd>{{ s.fetchedAt | date:'dd-MM-y, HH:mm':'':'pt' }}</dd>
              @if (archive.rule() && s.copiedAt && s.copiedAt !== s.fetchedAt) { <dt>Cópia de</dt><dd>{{ s.copiedAt | date:'dd-MM-y, HH:mm':'':'pt' }} (os dados publicados não mudaram desde então)</dd> }
              @if (s.legislature) { <dt>Legislatura</dt><dd>{{ s.legislature }}</dd> }
              <dt>Licença</dt><dd>{{ s.licence }} · <a [href]="s.licenceUrl ?? s.page" target="_blank" rel="noopener">ver na página oficial ↗</a></dd>
              <dt>SHA-256</dt><dd><code class="hash">{{ s.sha256 }}</code></dd>
            </dl>
            @if (s.note) { <p class="note">{{ s.note }}</p> }
            <div class="actions">
              <a [href]="s.url" target="_blank" rel="noopener">Ficheiro oficial ↗</a>
              @if (archive.urlOf(s.sha256); as copyUrl) { <a [href]="copyUrl" target="_blank" rel="noopener">A nossa cópia ↗</a> }
            </div>
          </li>
        }
      </ul>

      @if (logos().length) {
        <section class="logos">
          <h2>Símbolos dos partidos</h2>
          <p>Cada símbolo é a imagem do registo do Tribunal Constitucional, publicada sem alterações.</p>
          <ul>
            @for (l of logos(); track l.code) {
              <li><b>{{ l.code }}</b> · <a [href]="l.logo.sourceUrl" target="_blank" rel="noopener">original ↗</a> ·
                <a [href]="archive.urlOf(l.logo.sha256) ?? l.logo.path" target="_blank" rel="noopener">a nossa cópia ↗</a><br><code class="hash">{{ l.logo.sha256 }}</code></li>
            }
          </ul>
        </section>
      }

      @if (archive.rule(); as rule) {
        <section class="how">
          <h2>Arquivo</h2>
          <p>{{ rule }} Assim continua a ser possível descarregar a versão de cada ficheiro oficial que produziu os dados do site, mesmo depois de a fonte a mudar.</p>
        </section>
      }

      <section class="how">
        <h2>Como confirmar</h2>
        <ol>
          <li>@if (archive.rule()) {Descarrega a nossa cópia (ou o ficheiro oficial).} @else {Descarrega o ficheiro oficial.}</li>
          <li>Calcula a impressão digital: no Windows <code>certutil -hashfile NOME SHA256</code>,
              no Mac ou Linux <code>shasum -a 256 NOME</code>.</li>
          <li>Compara com o valor acima. Se for igual, o ficheiro é exatamente o que usámos.</li>
        </ol>
        <p>Se o ficheiro oficial de hoje der outro valor, ou é uma versão nova, ou mudaram partes que não usamos
           (algumas páginas HTML mudam partes técnicas a cada pedido; essas estão assinaladas na nota de cada ficheiro). Para saber qual, compara o conteúdo.
           @if (archive.rule()) {Só guardamos uma cópia nova quando os dados que publicamos mudam: a nossa cópia é a versão que produziu os dados mostrados.}</p>
        <p>As regras (o que conta como lugar, quem é líder, como se lê uma votação, etc.) estão escritas no botão
           <span class="chip">fonte</span> de cada valor.</p>
      </section>
    } @else {
      <p data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 32px; }
    .title { margin: 0 0 12px; font-size: clamp(30px, 5vw, 44px); font-weight: 600; letter-spacing: -.02em; }
    .intro p { margin: 0 0 10px; max-width: 64ch; font-size: 17px; color: var(--ink); }
    /* Looks like the source button next to every value */
    .chip { font-weight: 600; font-size: .9em; color: var(--green); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .src { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px; display: grid; gap: 10px; }
    .src h2 { margin: 0; font-size: 17px; font-weight: 600; }
    .src h2 a { color: var(--ink); text-decoration: none; }
    .src h2 a:hover { color: var(--green); }
    dl { margin: 0; display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; font-size: 14px; }
    dt { color: var(--muted); font-size: 13px; font-weight: 600; padding-top: 1px; }
    dd { margin: 0; min-width: 0; }
    code { font-family: var(--mono); font-size: 12.5px; background: var(--band); padding: 1px 5px; border-radius: 4px; }
    .hash { word-break: break-all; }
    .note { margin: 0; font-size: 13.5px; color: var(--muted); max-width: 72ch; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .actions a { display: inline-flex; align-items: center; min-height: 40px; font-size: 14px; font-weight: 600; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 6px; color: var(--ink); text-decoration: none; }
    .actions a:hover { border-color: var(--green); }
    .logos h2 { font-size: 20px; font-weight: 600; color: var(--ink); margin: 0 0 10px; }
    .logos p { margin: 0 0 8px; color: var(--muted); }
    .logos ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: 13.5px; }
    .how { background: var(--band); border-radius: var(--radius); padding: 18px 20px; }
    .how h2 { font-size: 20px; font-weight: 600; color: var(--ink); margin: 0 0 10px; }
    .how ol { padding-left: 20px; display: grid; gap: 6px; margin: 0 0 12px; }
    .how p { margin: 0 0 8px; color: var(--muted); max-width: 64ch; }
    .how p:last-child { margin-bottom: 0; }
    @media (max-width: 480px) { dl { grid-template-columns: 1fr; } dt { margin-top: 6px; } }
  `
})
export class SourcesComponent {
  readonly provenance = inject(ProvenanceService);
  readonly archive = inject(ArchiveService);

  // Loading the files registers their receipts; the list shows every one of them.
  private readonly parties = toSignal(inject(PartiesService).file$);
  private readonly votes = toSignal(inject(VotesService).file$);
  private readonly deputies = toSignal(inject(DeputiesService).file$);
  private readonly activity = toSignal(inject(ActivityService).file$);
  private readonly deputyActivity = toSignal(inject(DeputyActivityService).shared$);
  private readonly glossary = inject(GlossaryService);

  /** Every logo shown on the site, with where it came from and its fingerprint. */
  readonly logos = computed(() => (this.parties()?.parties ?? []).filter(p => p.logo).map(p => ({ code: p.code, logo: p.logo! })));

  loaded(): boolean {
    return !!this.parties() && !!this.votes() && !!this.deputies() && !!this.activity() && !!this.deputyActivity();
  }
}
