import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { voteDescription, voteName } from '../../core/site/seo-text';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ThemeChipComponent } from '../../core/ui/theme-chip.component';
import { BudgetService } from '../../core/data/budget.service';
import { VotesService } from '../../core/data/votes.service';
import { VoteBarComponent } from '../votes/vote-bar.component';
import { POSITION_LABEL, authorsText, dissentSummary, ptDate, voteItems } from '../votes/vote-receipts';
import { JointComponent } from '../initiatives/joint.component';
import { PercursoComponent } from '../initiatives/percurso.component';
import { ResumoComponent } from '../initiatives/resumo.component';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { L3AuthorsComponent } from '../../shared/l3/l3-authors.component';
import { FLAGS } from '../../core/flags/flag-catalog';
import { flagSegments, flagVars } from '../../core/flags/flag-text';
import { FlagTextComponent } from '../../core/flags/flag-text.component';
import { L3HeadComponent, L3Out } from '../../shared/l3/l3-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { VoteTuComponent } from './vote-tu.component';

/**
 * One first-reading vote on its own page (L3, docs/design.md §7.9): the L3 head and key facts, the AI summary, then «Como votou
 * cada partido» (the bar, the deputies who voted apart, the official notes), the initiative's whole route, the initiatives
 * debated with it, and «Ligado a».
 */
@Component({
  selector: 'vp-vote',
  standalone: true,
  imports: [SectionHeadComponent, RouterLink, CheckedTagComponent, FlagTextComponent, JointComponent, PercursoComponent, ResumoComponent, ThemeChipComponent, VoteBarComponent,
    L3HeadComponent, StatStripComponent, L3PageComponent, L3RelatedComponent, VoteTuComponent, L3AuthorsComponent],
  template: `
    @if (file(); as f) {
      @if (vote(); as v) {
        <vp-l3-page>
          <ng-container top>
            <vp-l3-head [trail]="{ label: 'Votações', link: '/votacoes' }" [kind]="v.type.value + ' ' + v.number" [meta]="['Votação na generalidade', date(v.dates.generalidade)]"
              [title]="simple() ?? v.title.value" [official]="simple() ? v.title.value : null" [out]="out()" [path]="'/votacao/' + v.id" [src]="items()" [srcTitle]="v.type.value + ' ' + v.number">
              <ng-container chips>
                <vp-theme-chip [committee]="v.theme.name" [ended]="!!v.stage?.end" />
                <span class="result" [class.ok]="v.result.value === 'Aprovado'" [class.no]="v.result.value === 'Rejeitado'">{{ v.result.value ?? 'A fonte não indica' }}</span>
                <vp-l3-authors [groups]="v.authors.kind === 'grupo' ? v.authors.names : []" [text]="v.authors.kind === 'grupo' ? null : authors(v)" />
              </ng-container>
            </vp-l3-head>
            <vp-vote-tu [vote]="v" />
            <vp-stat-strip [cells]="facts()" />
            <!-- E3: the law's text in plain words (laws only; nothing for other votes). -->
            <vp-resumo [iniId]="v.iniId" />
            @if (changedNote(); as s) {
              <p class="flag-note"><vp-flag-text [segments]="s" [href]="v.links.official" /></p>
            }
          </ng-container>

          <section aria-labelledby="h-votos">
            <vp-section-head id="h-votos" title="Como votou cada partido" />
            <div class="blk">
              @if (v.conflict) { <p class="conflict"><b>A fonte contradiz-se.</b> {{ v.conflict }}</p> }
              @if (v.unanimous && !v.conflict) {
                <p class="unan">Marcada como unânime no ficheiro oficial.@if (v.vote.line) { Linha oficial: {{ v.vote.line }} }</p>
              } @else if (v.vote.positions) {
                <vp-vote-bar [vote]="v" [parties]="f.parties" />
                @if (dissent().length) {
                  <details class="dissent" open>
                    <summary>
                      @for (d of dissent(); track d.party + d.position; let last = $last) {
                        {{ d.count }} {{ d.count === 1 ? 'deputado' : 'deputados' }} do {{ d.party }} na coluna {{ positionLabel[d.position].toLowerCase() }}{{ last ? '' : ' · ' }}
                      }
                    </summary>
                    <p>
                      @for (d of dissent(); track d.party + d.position) {
                        @if (d.names.length) { <span><b>{{ d.party }}, {{ positionLabel[d.position].toLowerCase() }}:</b> {{ d.names.join(', ') }}</span> }
                      }
                    </p>
                  </details>
                } @else { <p class="unan">Nenhum deputado votou à parte do seu partido.</p> }
              }
              @if (v.description) { <p class="official-note"><b>Descrição oficial da votação:</b> {{ v.description.value }}</p> }
              @if (v.phaseNote) { <p class="official-note"><b>Nota oficial:</b> {{ v.phaseNote.value }}</p> }
              @if (v.alsoRecordedAs.length) {
                <p class="unan">A mesma votação está registada também em
                  @for (o of v.alsoRecordedAs; track o.id; let last = $last) {
                    <a [routerLink]="['/votacao', o.id]">{{ o.type }} {{ o.number }}</a>{{ last ? '.' : ', ' }}
                  }
                  (mesma data, reunião, descrição, nota da fase, linha e resultado).@if (!v.unanimous) { Conta uma vez no Vota tu e nas percentagens de «Como vota» e «Com quem vota».}
                </p>
              }
            </div>
          </section>

          <!-- The initiative's whole route: this vote is one step of it. -->
          @if (v.stage) { <vp-percurso [iniId]="v.iniId" [stage]="v.stage" [shownVote]="v.id" /> }
          <!-- The initiatives debated together with this one; nothing when the file lists none. -->
          <vp-joint [iniId]="v.iniId" />
          <vp-l3-related [links]="related()" />
          <vp-checked [files]="[f]" />
        </vp-l3-page>
      } @else {
        <h1>Votação não encontrada</h1>
        <p class="note">Não há nenhuma votação com este número nos dados publicados. <a routerLink="/votacoes">Ver todas as votações</a></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    h1 { margin: 0; font-size: clamp(28px, 4vw, 40px); }
    .note { margin: 0; font-size: 14px; color: var(--muted); }
    .blk { display: grid; gap: 10px; margin-top: 14px; min-width: 0; }
    .unan { margin: 0; font-size: 14px; color: var(--muted); white-space: pre-line; }
    .official-note { margin: 0; font-size: 14px; line-height: 1.5; white-space: pre-line; }
    .conflict { margin: 0; font-size: 14px; line-height: 1.45; background: var(--band); border-left: 3px solid var(--green-2); border-radius: 0 6px 6px 0; padding: 8px 12px; }
    .dissent { font-size: 14px; }
    .dissent summary { cursor: pointer; font-weight: 600; }
    @media (max-width: 560px) { .dissent summary { display: flex; align-items: center; min-height: 44px; } }
    .dissent p { margin: 6px 0 0; display: grid; gap: 4px; color: var(--muted); }
    /* A changed vote: soft, one paragraph of context. */
    .flag-note { margin: 0; padding: 8px 12px; border-left: 3px solid var(--line-strong); font-size: 14px; color: var(--muted); }
  `
})
export class VoteComponent {
  /** Route param (official vote id), bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly file = toSignal(inject(VotesService).file$);
  readonly vote = computed(() => this.file()?.votes.find(v => v.id === this.id()));
  /** The law's simple title (ia/titulos.json): the h1 when there is one, as on the initiative page and every list row. */
  private readonly titles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  readonly simple = computed((): string | null => { const v = this.vote(); return v?.iniId ? this.titles()[v.iniId] || null : null; });
  readonly date = ptDate;
  readonly authors = authorsText;
  readonly positionLabel = POSITION_LABEL;
  readonly dissent = computed(() => this.vote() ? dissentSummary(this.vote()!) : []);
  readonly items = computed(() => this.vote() ? voteItems(this.vote()!) : []);

  private readonly budget = toSignal(inject(BudgetService).file$);
  /** The vote is on a State Budget law (the one /orcamento shows the group votes of): the money side links to it. */
  readonly isBudget = computed(() => {
    const v = this.vote();
    return !!v && !!this.budget()?.years.some(y => y.vote?.law.value === `${v.type.value} ${v.number}`);
  });
  /** Set when this vote's result or official line changed in the file since it was first published. */
  readonly changed = computed(() => this.file()?.flags?.find(f => f.kind === 'vote-changed' && f.id === this.id()) ?? null);
  /** The note for a changed vote (sentence: flag-catalog.ts). */
  readonly changedNote = computed(() => {
    const c = this.changed();
    return c ? flagSegments(FLAGS['vote-changed'].page, flagVars({ ...c })) : null;
  });

  readonly out = computed((): L3Out[] => {
    const v = this.vote();
    if (!v) return [];
    return [
      { label: 'Página oficial', href: v.links.official },
      ...(v.links.text ? [{ label: 'Texto integral', href: v.links.text }] : []),
      ...(v.links.notaTecnica ? [{ label: 'Nota técnica', href: v.links.notaTecnica }] : [])
    ];
  });

  /** Four facts: the result, the day, who proposed it, and where the initiative is now (or its final vote). */
  readonly facts = computed((): StatCell[] => {
    const v = this.vote();
    if (!v) return [];
    const out: StatCell[] = [
      { label: 'Resultado', n: v.result.value ?? 'A fonte não indica', sub: v.unanimous ? 'unânime no ficheiro oficial' : 'na generalidade', text: true },
      { label: 'Data', n: ptDate(v.dates.generalidade), text: true },
      { label: 'Proposto por', n: authorsText(v), text: true }
    ];
    if (v.finalResult?.value) out.push({ label: 'Votação final global', n: v.finalResult.value, sub: ptDate(v.dates.finalGlobal), text: true });
    else if (v.stage) out.push({ label: 'A iniciativa agora', n: v.stage.label, sub: `etapa ${v.stage.i + 1} de ${v.stage.n}`, text: true });
    return out;
  });

  readonly related = computed((): L3Link[] => {
    const v = this.vote();
    if (!v) return [];
    return [
      { kicker: 'Iniciativa', title: `${v.type.value} ${v.number}`, sub: v.stage ? `${v.stage.label} · o percurso, quem foi ouvido` : 'O percurso e quem foi ouvido', link: ['/iniciativa', v.iniId] },
      ...(this.isBudget() ? [{ kicker: 'Finanças', title: 'Orçamento do Estado', sub: 'O dinheiro desta lei, por área', link: '/orcamento' }] : []),
      { kicker: 'Votações', title: 'Todas as votações', sub: 'Na generalidade, as mais recentes primeiro', link: '/votacoes' }
    ];
  });

  private readonly title = pageTitle(
    () => this.file() ? (this.vote() ? voteName(this.vote()!.type.value, this.vote()!.number) : 'Votação não encontrada') : null,
    () => {
      const v = this.vote();
      return v ? voteDescription(v.result.value, v.dates.generalidade, v.title.value) : null;
    }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.vote());
}
