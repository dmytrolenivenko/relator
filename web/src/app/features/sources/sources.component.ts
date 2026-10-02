import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ActivityService } from '../../core/activity.service';
import { DeputyActivityService } from '../../core/deputy-activity.service';
import { GlossaryService } from '../../core/glossary/glossary.service';
import { DeputiesService } from '../../core/deputies.service';
import { PartiesService } from '../../core/parties.service';
import { ArchiveService } from '../../core/provenance/archive.service';
import { ProvenanceService } from '../../core/provenance/provenance.service';
import { VotesService } from '../../core/votes.service';
import { HowComponent } from '../how/how.component';

/** Two tabs: "Como funciona" (the method) and "Fontes" (every official file, its fingerprint, and how to check it). */
@Component({
  selector: 'vp-sources',
  standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink, HowComponent],
  template: `
    <nav class="tabs" aria-label="Secções">
      <a routerLink="/dados" [class.on]="tab() === 'como'" [attr.aria-current]="tab() === 'como' ? 'page' : null">Como funciona</a>
      <a routerLink="/dados" fragment="fontes" [class.on]="tab() === 'fontes'" [attr.aria-current]="tab() === 'fontes' ? 'page' : null">Fontes</a>
    </nav>

    @if (tab() === 'como') {
      <vp-how />
    } @else {
    <section class="intro">
      <h1 class="title">Fontes</h1>
      <p>Estes são os ficheiros oficiais usados no site. Para cada ficheiro guardamos a impressão digital (SHA-256) no momento em que foi descarregado,
         e publicamos a cópia exacta. Qualquer pessoa pode confirmar que não foi alterada.</p>
    </section>

    @if (loaded()) {
      <ul class="list">
        @for (s of provenance.allSources(); track s.id) {
          <li class="src">
            <h2><a [href]="s.page" target="_blank" rel="noopener">{{ s.name }} ↗</a></h2>
            <dl>
              <dt>Ficheiro</dt><dd><code>{{ s.fileName }}</code> · {{ s.bytes | number:'1.0-0':'pt' }} bytes</dd>
              <dt>Descarregado</dt><dd>{{ s.fetchedAt | date:'d MMM y, HH:mm':'':'pt' }}</dd>
              @if (s.copiedAt && s.copiedAt !== s.fetchedAt) { <dt>Cópia de</dt><dd>{{ s.copiedAt | date:'d MMM y, HH:mm':'':'pt' }} (o texto não mudou desde então)</dd> }
              @if (s.legislature) { <dt>Legislatura</dt><dd>{{ s.legislature }}</dd> }
              <dt>Licença</dt><dd>{{ s.licence }} · <a [href]="s.licenceUrl ?? s.page" target="_blank" rel="noopener">ver na página oficial ↗</a></dd>
              <dt>SHA-256</dt><dd><code class="hash">{{ s.sha256 }}</code></dd>
            </dl>
            @if (s.note) { <p class="note">{{ s.note }}</p> }
            <div class="actions">
              <a [href]="s.url" target="_blank" rel="noopener">Ficheiro oficial ↗</a>
              <a [href]="s.copy" target="_blank" rel="noopener">A nossa cópia ↗</a>
              @if (archive.urlOf(s.sha256); as a) { <a [href]="a" target="_blank" rel="noopener">Arquivo permanente ↗</a> }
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
                <a [href]="l.logo.path" target="_blank" rel="noopener">a nossa cópia ↗</a>
                @if (archive.urlOf(l.logo.sha256); as a) { · <a [href]="a" target="_blank" rel="noopener">arquivo permanente ↗</a> }<br><code class="hash">{{ l.logo.sha256 }}</code></li>
            }
          </ul>
        </section>
      }

      @if (archive.rule(); as rule) {
        <section class="how">
          <h2>Arquivo</h2>
          <p>{{ rule }} Assim é sempre possível ver o que a fonte oficial dizia num dado dia, mesmo depois de o Parlamento corrigir ou actualizar os dados.</p>
        </section>
      }

      <section class="how">
        <h2>Como confirmar</h2>
        <ol>
          <li>Descarrega a nossa cópia (ou o ficheiro oficial).</li>
          <li>Calcula a impressão digital: no Windows <code>certutil -hashfile NOME SHA256</code>,
              no Mac ou Linux <code>shasum -a 256 NOME</code>.</li>
          <li>Compara com o valor acima. Se for igual, o ficheiro é exactamente o que usámos.</li>
        </ol>
        <p>Se o ficheiro oficial de hoje der outro valor, não é igual, byte a byte, ao que usámos: pode ser uma versão nova dos dados.
           Algumas páginas HTML mudam em partes técnicas a cada pedido; essas estão assinaladas na própria ficha, e aí compara-se o texto, não a impressão digital.
           A nossa cópia é exactamente a versão usada neste site, na data indicada.</p>
        <p>As regras (o que conta como lugar, quem é líder, como se lê uma votação, etc.) estão escritas no botão
           <span class="chip">fonte</span> de cada valor e no código, em <code>tools/</code>.</p>
      </section>
    } @else {
      <p>A carregar…</p>
    }
    }
  `,
  styles: `
    :host { display: grid; gap: 32px; }
    .title { margin: 0 0 12px; font-size: 30px; letter-spacing: -.02em; }
    .tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--line); margin-bottom: -8px; }
    .tabs a { padding: 8px 14px; margin-bottom: -1px; font-size: 15px; color: var(--muted); text-decoration: none; border-bottom: 2px solid transparent; }
    .tabs a:hover { color: var(--ink); }
    .tabs a.on { color: var(--green); border-bottom-color: var(--green); font-weight: 600; }
    .intro p { margin: 0 0 10px; max-width: 64ch; color: var(--ink); }
    .chip { font: 500 10px/1 var(--mono); text-transform: uppercase; color: var(--green); background: var(--green-soft); border-radius: 999px; padding: 3px 7px; vertical-align: middle; }
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .src { background: var(--surface); border: 1px solid var(--line); border-left: 4px solid var(--green); border-radius: 10px; padding: 16px; display: grid; gap: 10px; }
    .src h2 { margin: 0; font-size: 17px; }
    .src h2 a { color: var(--ink); text-decoration: none; }
    .src h2 a:hover { color: var(--green); }
    dl { margin: 0; display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; font-size: 14px; }
    dt { color: var(--muted); }
    dd { margin: 0; min-width: 0; }
    code { font-family: var(--mono); font-size: 12.5px; background: var(--bg); padding: 1px 5px; border-radius: 4px; }
    .hash { word-break: break-all; }
    .note { margin: 0; font-size: 13.5px; color: var(--muted); max-width: 72ch; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .actions a { font-size: 14px; padding: 7px 12px; border: 1px solid var(--line); border-radius: 8px; color: var(--ink); text-decoration: none; }
    .actions a:hover { border-color: var(--green); }
    .logos h2 { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); margin: 0 0 10px; }
    .logos p { margin: 0 0 8px; color: var(--muted); }
    .logos ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: 13.5px; }
    .how h2 { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); margin: 0 0 10px; }
    .how ol { padding-left: 20px; display: grid; gap: 6px; margin: 0 0 12px; }
    .how p { margin: 0 0 8px; color: var(--muted); max-width: 64ch; }
    @media (max-width: 480px) { dl { grid-template-columns: 1fr; } dt { margin-top: 6px; } }
  `
})
export class SourcesComponent {
  readonly provenance = inject(ProvenanceService);
  readonly archive = inject(ArchiveService);

  /** Which tab is open: "#fontes" in the address opens Fontes, so links can point straight at it. */
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  readonly tab = computed(() => this.fragment() === 'fontes' ? 'fontes' : 'como');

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
