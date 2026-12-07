import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ActivityService } from '../../core/data/activity.service';
import { BudgetService } from '../../core/data/budget.service';
import { InfluenceService } from '../../core/data/influence.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { initiativeDescription, initiativeName } from '../../core/site/seo-text';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { ThemeChipComponent } from '../../core/ui/theme-chip.component';
import { VotesService } from '../../core/data/votes.service';
import { authorLine, authorShort, authorText } from '../party/initiative-authors';
import { ptDate, ptDateIn, stageItem, voteItems } from '../votes/vote-receipts';
import { LawFootprintComponent } from '../influencia/law-footprint.component';
import { lawPath } from '../influencia/laws';
import { JointComponent } from './joint.component';
import { PercursoComponent } from './percurso.component';
import { ResumoComponent } from './resumo.component';
import { VoteBarComponent } from '../votes/vote-bar.component';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';

/**
 * One initiative on its own page (L3, docs/design.md §7.9), also the page of a law on /leis and /em-discussao: the L3 head and
 * key facts, the AI summary, its whole route (every vote sits in it at its phase), the initiatives debated with it, who was
 * heard and what changed, and «Ligado a».
 */
@Component({
  selector: 'vp-initiative',
  standalone: true,
  imports: [SectionHeadComponent, RouterLink, CheckedTagComponent, JointComponent, LawFootprintComponent, PercursoComponent, ResumoComponent, ThemeChipComponent, VoteBarComponent,
    L3HeadComponent, StatStripComponent, L3PageComponent, L3RelatedComponent],
  template: `
    @if (file(); as f) {
      @if (item(); as i) {
        <vp-l3-page>
          <ng-container top>
            <vp-l3-head [trail]="{ label: 'Iniciativas', link: '/iniciativas' }" [kind]="i.type + ' ' + i.number" [meta]="['entrada ' + date(i.entrada)]"
              [title]="i.title" [out]="[{ label: 'Página oficial', href: i.url }]" [path]="'/iniciativa/' + i.iniId" [src]="receipt()" [srcTitle]="i.type + ' ' + i.number">
              <ng-container chips>
                <vp-theme-chip [committee]="theme()" [ended]="!!i.stage?.end" />
                @if (i.stage) { <span class="result" [class.ok]="i.stage.end === 'publicada'" [class.no]="i.stage.end === 'rejeitada' || i.stage.end === 'nao-admitida'">{{ i.stage.label }}</span> }
                <span>{{ authors(i.authors) }}</span>
              </ng-container>
            </vp-l3-head>
            <vp-stat-strip [cells]="facts()" />
            <!-- E3: the law's text in plain words (AI, labelled; nothing when there is no checked summary). -->
            <vp-resumo [iniId]="i.iniId" />
          </ng-container>

          @if (i.stage) {
            <vp-percurso [iniId]="i.iniId" [stage]="i.stage" />
          } @else {
          @if (vote(); as v) {
            <!-- Older data, no route: its first-reading vote on its own. -->
            <section aria-labelledby="h-gen">
              <vp-section-head id="h-gen" title="Votação na generalidade" [note]="date(v.dates.generalidade)" />
              <div class="blk">
                <span class="result" [class.ok]="v.result.value === 'Aprovado'" [class.no]="v.result.value === 'Rejeitado'">{{ v.result.value ?? 'A fonte não indica' }}</span>
                @if (v.vote.positions && !v.unanimous) { <vp-vote-bar [vote]="v" [parties]="parties()" /> }
                <a [routerLink]="['/votacao', v.id]">Página da votação ›</a>
              </div>
            </section>
          } @else if (i.status) {
            <p class="note">Última fase: {{ dateIn(i.status) }}</p>
          }
          }
          <!-- The initiatives debated together with it (IniciativasConjuntas); nothing when the file lists none. -->
          <vp-joint [iniId]="i.iniId" />
          <!-- Influência: opinions, hearings and the public consultation of this initiative; nothing when the file has none. -->
          <vp-law-footprint [iniId]="i.iniId" />
          <vp-l3-related [links]="related()" />
          <vp-checked [files]="[f, votesFile()]" />
        </vp-l3-page>
      } @else {
        <h1>Iniciativa não encontrada</h1>
        <p class="note">Não há nenhuma iniciativa com este número nos dados publicados. <a routerLink="/iniciativas">Ver todas as iniciativas</a></p>
      }
    } @else {
      <p class="note" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); }
    .note { margin: 0; font-size: 14px; color: var(--muted); }
    .blk { display: grid; justify-items: start; gap: 10px; margin-top: 14px; }
    .blk vp-vote-bar { justify-self: stretch; }
  `
})
export class InitiativeComponent {
  /** Route param (official IniId), bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly file = toSignal(inject(ActivityService).file$);
  readonly votesFile = toSignal(inject(VotesService).file$);
  private readonly influence = toSignal(inject(InfluenceService).optional$);
  private readonly budget = toSignal(inject(BudgetService).file$);
  readonly item = computed(() => this.file()?.initiatives[this.id()] ?? null);
  /** Its first-reading vote: the most recent one recorded for it (the same rule as the lists). */
  readonly vote = computed(() => (this.votesFile()?.votes ?? [])
    .filter(v => v.iniId === this.id())
    .sort((a, b) => (b.dates.generalidade ?? '').localeCompare(a.dates.generalidade ?? ''))[0] ?? null);
  readonly parties = computed(() => this.votesFile()?.parties ?? []);
  readonly theme = computed(() => {
    const t = this.item()?.themeId;
    return t ? this.file()?.themes.find(x => x.id === t)?.name ?? null : null;
  });
  readonly date = ptDate;
  readonly dateIn = ptDateIn;
  readonly authors = authorLine;

  /** The hearings and audiences whose record cites it (influencia.json). */
  private readonly heard = computed(() => {
    const f = this.influence(), id = this.id();
    return { audicoes: f?.audicoes.filter(h => h.ini.includes(id)).length ?? 0, audiencias: f?.audiencias.filter(h => h.ini.includes(id)).length ?? 0 };
  });
  private readonly isBudget = computed(() => {
    const i = this.item();
    return !!i && !!this.budget()?.years.some(y => y.vote?.law.value === `${i.type} ${i.number}`);
  });

  readonly receipt = computed((): ReceiptItem[] => {
    const f = this.file(), i = this.item();
    if (!f || !i) return [];
    const stage = stageItem(i.stage, i.url);
    return [{
      label: `${i.type} ${i.number}`,
      value: `${i.title}\nProposto por ${authorText(i.authors)}\nEntrada: ${ptDate(i.entrada)}` + (i.status ? `\nÚltima fase: ${ptDateIn(i.status)}` : ''),
      src: f.src.all, verifyUrl: i.url
    }, ...(stage ? [stage] : []), ...(this.vote() ? voteItems(this.vote()!) : [])];
  });

  /** Four facts: where it is, its first-reading vote, its final vote (or who proposed it), and how many were heard. */
  readonly facts = computed((): StatCell[] => {
    const i = this.item();
    if (!i) return [];
    const out: StatCell[] = [];
    if (i.stage) out.push({ label: 'Onde está', n: i.stage.label, sub: `etapa ${i.stage.i + 1} de ${i.stage.n}${i.stage.date ? ` · desde ${ptDate(i.stage.date)}` : ''}`, text: true });
    if (i.genResult) out.push({ label: 'Na generalidade', n: i.genResult, sub: this.vote() ? ptDate(this.vote()!.dates.generalidade) : null, text: true });
    if (i.finalApproved) out.push({ label: 'Votação final global', n: 'Aprovado', sub: ptDate(i.finalApproved), text: true });
    else out.push({ label: 'Proposto por', n: authorShort(i.authors), text: true });
    const h = this.heard();
    if (h.audicoes + h.audiencias) out.push({ label: 'Ouvidos', n: String(h.audicoes + h.audiencias), sub: `${h.audicoes} ${h.audicoes === 1 ? 'audição' : 'audições'} · ${h.audiencias} ${h.audiencias === 1 ? 'audiência' : 'audiências'}` });
    return out.slice(0, 4);
  });

  readonly related = computed((): L3Link[] => {
    const i = this.item();
    if (!i) return [];
    const v = this.vote(), h = this.heard();
    const out: L3Link[] = [];
    if (v) out.push({ kicker: 'Votação', title: `Na generalidade · ${ptDate(v.dates.generalidade)}`, sub: `${v.result.value ?? 'Sem resultado'} · como votou cada deputado`, link: ['/votacao', v.id] });
    if (h.audicoes) out.push({ kicker: 'Audições', title: `${h.audicoes} sobre esta iniciativa`, sub: 'Quem a comissão chamou', link: '/audicoes', query: { ini: i.iniId } });
    if (h.audiencias) out.push({ kicker: 'Audiências', title: `${h.audiencias} sobre esta iniciativa`, sub: 'Quem pediu para ser recebido', link: '/audiencias', query: { ini: i.iniId } });
    if (this.isBudget()) out.push({ kicker: 'Finanças', title: 'Orçamento do Estado', sub: 'O dinheiro desta lei, por área', link: '/orcamento' });
    // Its row on Leis or Em discussão: only for a law those lists have (influencia.json's own initiatives), never a dead ?abrir=.
    const law = this.influence()?.initiatives[i.iniId];
    if (law && (law.stage?.end === 'publicada' || (law.stage && !law.stage.end))) {
      const path = lawPath(law.stage);
      out.push({ kicker: 'Influência', title: path === '/leis' ? 'Na lista Leis' : 'Na lista Em discussão', sub: 'Com as outras leis', link: path, query: { abrir: i.iniId } });
    }
    return out;
  });

  private readonly title = pageTitle(
    () => this.file() ? (this.item() ? initiativeName(this.item()!.type, this.item()!.number) : 'Iniciativa não encontrada') : null,
    () => {
      const i = this.item();
      return i ? initiativeDescription(i.type, i.number, i.entrada, authorText(i.authors), i.title) : null;
    }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.item());
}
