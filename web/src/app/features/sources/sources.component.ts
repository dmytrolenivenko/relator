import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, EMPTY, ignoreElements, map, merge, Observable, tap } from 'rxjs';
import { ActivityService } from '../../core/data/activity.service';
import { AmendmentsService } from '../../core/data/amendments.service';
import { BudgetService } from '../../core/data/budget.service';
import { ConcursosService } from '../../core/data/concursos.service';
import { DerivedService } from '../../core/data/derived.service';
import { InfluenceService } from '../../core/data/influence.service';
import { DeputyActivityService } from '../../core/data/deputy-activity.service';
import { GlossaryService } from '../../core/glossary/glossary.service';
import { DeputiesService } from '../../core/data/deputies.service';
import { Logo, Source } from '../../core/models/party.models';
import { PartiesService } from '../../core/data/parties.service';
import { ProvenanceService } from '../../core/provenance/provenance.service';
import { VotesService } from '../../core/data/votes.service';

/** The areas of the Fontes list, each claiming the source ids that start with its publishers' prefixes (tools/*.mjs sets the ids). */
const SOURCE_GROUPS = [
  { label: 'Parlamento e partidos', ids: /^(ar|tc)-/ },
  { label: 'Orçamento', ids: /^(eo|eurostat|eu-sec)/ },
  { label: 'Contratos e concursos', ids: /^(base|cpv|sioe|cne)/ },
  { label: 'Fundos europeus', ids: /^(prr|pt2030)/ },
  { label: 'Registo de transparência da UE', ids: /^eu-registo/ }
];

/** "Fontes" tab of Sobre: every official file the current data uses, its fingerprint, and how to check it. */
@Component({
  selector: 'vp-sources',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  template: `
    <section class="intro">
      <p>Estes são os ficheiros oficiais usados no site. Para cada ficheiro guardamos a impressão digital (SHA-256) no momento em que foi descarregado:
         qualquer pessoa pode descarregar o ficheiro oficial e confirmar que é o mesmo.</p>
    </section>

    @if (loaded()) {
      @for (g of groups(); track g.label) {
      <details class="group">
      <summary><h2>{{ g.label }}</h2><span class="count">{{ g.sources.length }} {{ g.sources.length === 1 ? 'ficheiro' : 'ficheiros' }}</span></summary>
      <ul class="list">
        @for (s of g.sources; track s.id) {
          <li class="src">
            <h2><a [href]="s.page" target="_blank" rel="noopener">{{ s.name }} ↗</a></h2>
            <dl>
              <dt>Ficheiro</dt><dd><code>{{ s.fileName }}</code> · {{ s.bytes | number:'1.0-0':'pt' }} bytes</dd>
              <dt>Verificado</dt><dd>{{ s.fetchedAt | date:'dd-MM-y, HH:mm':'':'pt' }}</dd>
              @if (s.legislature) { <dt>Legislatura</dt><dd>{{ s.legislature }}</dd> }
              <dt>Licença</dt><dd>{{ s.licence }} · <a [href]="s.licenceUrl ?? s.page" target="_blank" rel="noopener">ver na página oficial ↗</a></dd>
              <dt>SHA-256</dt><dd><code class="hash">{{ s.sha256 }}</code></dd>
            </dl>
            @if (s.note) { <p class="note">{{ s.note }}</p> }
            <div class="actions">
              <a [href]="s.url" target="_blank" rel="noopener">Ficheiro oficial ↗</a>
            </div>
          </li>
        }
      </ul>
      </details>
      }

      @if (logos().length) {
        <section class="logos">
          <h2>Símbolos dos partidos</h2>
          <p>Cada símbolo é a imagem do registo do Tribunal Constitucional, publicada sem alterações.</p>
          <ul>
            @for (l of logos(); track l.code) {
              <li><b>{{ l.code }}</b> · <a [href]="l.logo.sourceUrl" target="_blank" rel="noopener">original ↗</a> ·
                <a [href]="l.logo.path" target="_blank" rel="noopener">a nossa cópia ↗</a><br><code class="hash">{{ l.logo.sha256 }}</code></li>
            }
          </ul>
        </section>
      }

      <section class="how">
        <h2>Como confirmar</h2>
        <ol>
          <li>Descarrega o ficheiro oficial.</li>
          <li>Calcula a impressão digital: no Windows <code>certutil -hashfile NOME SHA256</code>,
              no Mac ou Linux <code>shasum -a 256 NOME</code>.</li>
          <li>Compara com o valor acima. Se for igual, o ficheiro é exatamente o que usámos.</li>
        </ol>
        <p>Se o ficheiro oficial de hoje der outro valor, ou é uma versão nova, ou mudaram partes que não usamos
           (algumas páginas HTML mudam partes técnicas a cada pedido; essas estão assinaladas na nota de cada ficheiro). Para saber qual, compara o conteúdo.</p>
        <p>As regras (o que conta como lugar, quem é líder, como se lê uma votação, etc.) estão escritas no botão
           <span class="chip">fonte</span> de cada valor.</p>
      </section>
    } @else {
      <p data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 32px; }
    .intro p { margin: 0 0 10px; max-width: 70ch; font-size: 17px; color: var(--ink); }
    /* Looks like the source button next to every value */
    .chip { font-weight: 600; font-size: .9em; color: var(--green); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    /* One group per area, closed: its name and how many files; open, one file per row between thin rules (no box per file). */
    .group { border-bottom: 1px solid var(--line-strong); }
    .group:first-of-type { border-top: 1px solid var(--line-strong); }
    .group > summary { display: flex; align-items: baseline; gap: 12px; min-height: 52px; padding: 12px 0; cursor: pointer; list-style: none; }
    .group > summary::-webkit-details-marker { display: none; }
    .group > summary h2 { margin: 0; flex: 1; font-size: 19px; font-weight: 600; color: var(--ink); }
    .group[open] > summary h2 { color: var(--green); }
    .count { font-size: 14px; color: var(--muted); }
    .list { list-style: none; margin: 0; padding: 0; display: grid; border-top: 1px solid var(--line); }
    .src { display: grid; gap: 10px; padding: 18px 0; border-bottom: 1px solid var(--line); }
    .src:last-child { border-bottom: 0; }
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
    .actions a { display: inline-flex; align-items: center; min-height: 44px; font-size: 14px; font-weight: 600; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: 6px; color: var(--green); text-decoration: none; }
    .actions a:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .logos h2, .how h2 { margin: 0 0 12px; padding-bottom: 10px; border-bottom: 1px solid var(--line-strong); font-size: clamp(22px, 3vw, 28px); font-weight: 600; color: var(--ink); }
    .logos p { margin: 0 0 8px; color: var(--muted); }
    .logos ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; font-size: 13.5px; }
    .how { background: var(--band); border-radius: var(--radius); padding: 18px 20px; }
    .how ol { padding-left: 20px; display: grid; gap: 6px; margin: 0 0 12px; }
    .how p { margin: 0 0 8px; color: var(--muted); max-width: 64ch; }
    .how p:last-child { margin-bottom: 0; }
    @media (max-width: 480px) { dl { grid-template-columns: 1fr; } dt { margin-top: 6px; } }
  `
})
export class SourcesComponent {
  readonly provenance = inject(ProvenanceService);

  private readonly http = inject(HttpClient);
  private readonly partiesService = inject(PartiesService);
  private readonly votes$ = inject(VotesService).file$;
  private readonly deputies$ = inject(DeputiesService).file$;
  private readonly activity$ = inject(ActivityService).file$;
  private readonly deputyActivity$ = inject(DeputyActivityService).shared$;
  private readonly influence = inject(InfluenceService);
  private readonly derived = inject(DerivedService);
  private readonly budget$ = inject(BudgetService).file$;
  private readonly amendments$ = inject(AmendmentsService).file$;
  private readonly concursos$ = inject(ConcursosService).file$;
  private readonly glossary = inject(GlossaryService);

  /** One small file built with the site (tools/slices.mjs): every source once, plus the logos, under 100 KB instead of the 10 MB of data files
   *  that used to be read only to register their receipts. Where it is not there (404: the dev server) the files are read one by one, as before. */
  private readonly view = toSignal(this.http.get<{ sources: Source[]; logos: { code: string; logo: Logo }[] }>('data/sources.json').pipe(
    tap(f => this.provenance.register(f.sources)),
    catchError(() => this.loadEach())
  ));

  /** Fallback: loading each file registers its receipts. Parliament's five must arrive; Finanças and Influência are optional here, so the tab
   *  shows Parliament's files even while (or if) one of those fails to load. */
  private loadEach(): Observable<{ logos: { code: string; logo: Logo }[] }> {
    const optional: Observable<unknown>[] = [this.budget$, this.amendments$, this.concursos$, this.influence.optional$, this.influence.eu$,
      this.derived.index$, this.derived.barometro$, this.derived.fundos$];
    return merge(
      merge(...optional.map(o => o.pipe(catchError(() => EMPTY)))).pipe(ignoreElements()),
      combineLatest([this.partiesService.file$, this.votes$, this.deputies$, this.activity$, this.deputyActivity$]).pipe(
        map(([parties]) => ({ logos: parties.parties.filter(p => p.logo).map(p => ({ code: p.code, logo: p.logo! })) })))
    );
  }

  /** Every registered file, by area (the publisher's id prefix); an id no area claims goes in «Outros». */
  readonly groups = computed(() => {
    const all = this.provenance.allSources();
    const claimed = new Set<string>();
    const out = SOURCE_GROUPS.map(g => {
      const sources = all.filter(s => !claimed.has(s.id) && g.ids.test(s.id));
      sources.forEach(s => claimed.add(s.id));
      return { label: g.label, sources };
    });
    out.push({ label: 'Outros', sources: all.filter(s => !claimed.has(s.id)) });
    return out.filter(g => g.sources.length);
  });

  /** Every logo shown on the site, with where it came from and its fingerprint. */
  readonly logos = computed(() => this.view()?.logos ?? []);

  loaded(): boolean {
    return !!this.view();
  }
}
