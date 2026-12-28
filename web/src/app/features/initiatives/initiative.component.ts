import { FollowButtonComponent } from '../../shared/follow-button.component';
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
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { PercursoService } from '../../core/data/percurso.service';
import { routeSteps } from '../../core/util/percurso-steps';
import { consultationState } from '../influencia/laws';
import { todayIso } from '../influencia/influencia.util';
import { Position } from '../../core/models/vote.models';
import { L3AuthorsComponent } from '../../shared/l3/l3-authors.component';
import { Initiative } from '../../core/models/activity.models';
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
    L3HeadComponent, StatStripComponent, L3PageComponent, L3RelatedComponent, L3AuthorsComponent, FollowButtonComponent],
  template: `
    @if (file(); as f) {
      @if (item(); as i) {
        <vp-l3-page>
          <ng-container top>
            <vp-l3-head [trail]="{ label: 'Iniciativas', link: '/iniciativas' }" [kind]="i.type + ' ' + i.number" [meta]="['entrada ' + date(i.entrada)]"
              [title]="simple() ?? i.title" [official]="simple() ? i.title : null" [out]="[{ label: 'Página oficial', href: i.url }]" [path]="'/iniciativa/' + i.iniId" [src]="receipt()" [srcTitle]="i.type + ' ' + i.number">
              <ng-container chips>
                <vp-theme-chip [committee]="theme()" [ended]="!!i.stage?.end" />
                @if (i.stage) { <span class="result" [class.ok]="i.stage.end === 'publicada'" [class.no]="i.stage.end === 'rejeitada' || i.stage.end === 'nao-admitida'">{{ i.stage.label }}</span> }
                <vp-l3-authors [groups]="i.authors.groups" [text]="otherAuthors(i.authors)" />
              </ng-container>
              <ng-container acts><vp-follow kind="iniciativa" [ref]="i.iniId" [name]="i.title" /></ng-container>
            </vp-l3-head>
            <!-- An open public consultation: the one thing a reader can do, so it sits in the head (owner, 09-12-2026). -->
            @if (consulta(); as c) {
              <p class="consulta"><b>{{ c.open ? 'Consulta pública aberta' : 'Consulta pública' }}</b> <span>{{ c.open ? 'Qualquer pessoa pode dar a sua opinião até ' + date(c.to) + '.' : 'Abre a ' + date(c.from) + ', até ' + date(c.to) + '.' }}</span>
                @if (i.url) { <a [href]="i.url" target="_blank" rel="noopener">Participar ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a> }</p>
            }
            <vp-stat-strip [cells]="facts()" />
            <!-- The latest plenary vote with each party's position, as in the opened list row (bar, then the parties by position). -->
            @if (lastVote(); as lv) {
              <div class="lastv">
                <p class="lv-h"><b>Última votação</b> · {{ lv.fase }}@if (lv.date) { · {{ date(lv.date) }} } @if (lv.result) { <span class="result" [class.ok]="lv.result === 'Aprovado'" [class.no]="lv.result === 'Rejeitado'">{{ lv.result }}</span> }@if (lv.unanimous) { <span class="un">por unanimidade</span> }</p>
                @if (lv.positions && !lv.unanimous) {
                  <vp-vote-bar variant="parties" [positions]="lv.positions" [parties]="lv.parties" />
                }
              </div>
            }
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
                @if (v.vote.positions && !v.unanimous) { <vp-vote-bar variant="parties" [vote]="v" [parties]="parties()" /> }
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
    .consulta { margin: 0; padding: 12px 14px; border-radius: 8px; background: var(--green-soft); font-size: 15px; line-height: 1.45; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
    .consulta b { color: var(--green); }
    .consulta a { font-weight: 600; margin-left: auto; }
    .lastv { display: grid; gap: 8px; }
    .lv-h { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; font-size: 14px; color: var(--muted); }
    .lv-h b { color: var(--ink); }
    .lv-h .un { font-size: 13px; }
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
  /** The authors that are not a parliamentary group, in words (the groups are party tags in the head). */
  otherAuthors(a: Initiative['authors']): string | null {
    if (!a.groups.length) return authorShort(a) || null;
    // «Grupos Parlamentares» is the file's word for «a group proposed it»: the tags already say which.
    return [/^grupos? parlamentar(es)?$/i.test(a.other ?? '') ? null : a.other, a.committee].filter(Boolean).join(' · ') || null;
  }

  /** Its simple title (ia/titulos.json): the h1 when there is one, as on every list row; the official title goes under it. */
  private readonly titles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  readonly simple = computed((): string | null => this.titles()[this.id()] || null);

  private readonly percurso = toSignal(inject(PercursoService).optional$, { initialValue: null });
  /** The next step of its route, while it is on its way (percurso.json). */
  private readonly next = computed(() => {
    const i = this.item(), s = i?.stage;
    if (!i || !s || s.end || s.i == null || s.n == null) return null;
    const steps = routeSteps(this.percurso(), i.iniId, { i: s.i, end: s.end });
    return steps?.[s.i + 1] ? { name: steps[s.i + 1].name, k: s.i + 2, n: s.n } : null;
  });
  /** The latest plenary vote in its route, with each party's position (percurso.json). */
  readonly lastVote = computed(() => {
    const f = this.percurso(), ini = f?.initiatives[this.id()];
    if (!f || !ini) return null;
    for (let k = ini.e.length - 1; k >= 0; k--) {
      const e = ini.e[k], v = e[3].at(-1);
      if (!v) continue;
      const [, result, pos, unanime] = v;
      const positions = pos ? Object.fromEntries(f.parties.map((p, x) => [p, pos[x] === '-' ? null : pos[x] as Position])) as Record<string, Position | null> : null;
      return { fase: e[1], date: e[0], result, unanimous: unanime === 1, positions, parties: f.parties };
    }
    return null;
  });
  /** Its public consultation, while open or about to open (influencia.json). */
  readonly consulta = computed(() => {
    const today = todayIso();
    const c = this.influence()?.consultations.find(x => x.ini === this.id() && consultationState(x.from, x.to, today) !== 'Terminada');
    return c ? { open: consultationState(c.from, c.to, today) === 'Aberta', from: c.from, to: c.to } : null;
  });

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

  /** Up to four facts: where it is, what comes next, its first-reading and final votes, and how many were heard (who proposed it is in the head). */
  readonly facts = computed((): StatCell[] => {
    const i = this.item();
    if (!i) return [];
    const out: StatCell[] = [];
    if (i.stage) out.push({ label: 'Onde está', n: i.stage.label, sub: `etapa ${i.stage.i + 1} de ${i.stage.n}${i.stage.date ? ` · desde ${ptDate(i.stage.date)}` : ''}`, text: true });
    const nx = this.next();
    if (nx) out.push({ label: 'A seguir', n: nx.name, sub: `etapa ${nx.k} de ${nx.n}`, text: true });
    if (i.genResult) out.push({ label: 'Na generalidade', n: i.genResult, sub: this.vote() ? ptDate(this.vote()!.dates.generalidade) : null, text: true });
    if (i.finalApproved) out.push({ label: 'Votação final global', n: 'Aprovado', sub: ptDate(i.finalApproved), text: true });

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
