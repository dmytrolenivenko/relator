import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/data/influence.service';
import { InfoComponent } from '../../core/ui/info.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { partyColor } from '../../core/site/party-colors';
import { LawVote } from '../../core/models/influence.models';
import { VoteBarComponent } from '../votes/vote-bar.component';
import { consultationState } from './laws';
import { hearingUrl, nf, ptDate, todayIso } from './influencia.util';
import { MoreComponent } from '../../shared/ui/more.component';

type Kind = 'consulta' | 'pedido' | 'parecer' | 'contributo' | 'audicao' | 'audiencia' | 'falta'
  | 'alteracao' | 'substituicao' | 'comparativo' | 'final' | 'redacao' | 'votacao' | 'diploma';

/** One dated step of a law's footprint. */
interface Step {
  key: string;
  date: string | null;
  kind: Kind;
  committee: string | null;
  /** Names, as the file writes them; a received opinion carries its PDF. */
  who: { name: string; url?: string }[];
  subject?: string;
  /** The official page of a hearing or an audience. */
  page?: string;
  state?: string;
  to?: string | null;
  /** The documents of the step (contributions, amendments, a final text): title as the file writes it, parties, the PDF. */
  docs?: { title: string; url: string; parties?: string[]; spontaneous?: boolean }[];
  vote?: LawVote;
  /** The law it became: "Lei n.º 64/2026". */
  law?: string;
  /** Same committee as the step before: a phone says it once, as a heading over its run of steps. */
  same?: boolean;
}

const KIND: Record<Kind, string> = {
  consulta: 'Consulta pública', pedido: 'Parecer pedido', parecer: 'Parecer recebido', contributo: 'Contributos escritos',
  audicao: 'Audição', audiencia: 'Audiência', falta: 'Audição ou audiência',
  alteracao: 'Propostas de alteração', substituicao: 'Texto de substituição', comparativo: 'Quadro comparativo',
  final: 'Texto final', redacao: 'Redação final', votacao: 'Votação', diploma: 'Publicada no Diário da República'
};
/** The link text of a step's document. */
const DOC: Partial<Record<Kind, string>> = {
  contributo: 'Contributo', alteracao: 'Proposta', substituicao: 'Texto', comparativo: 'O que mudou, lado a lado', final: 'Texto final', redacao: 'Redação final'
};
/** Names shown in a step before "e mais N". */
const SHOWN = 8;

/**
 * The footprint of one law, as Parliament's files already carry it (the "pegada legislativa" the lobbying law will require,
 * before it exists), as one dated line, oldest first: who was heard (opinions asked and received, written contributions,
 * hearings and audiences citing the law, the public consultation), then what happened (amendments with their parties, the
 * substitute text, the before/after table, the final text), how each group voted (vp-vote-bar), and the diploma published in the
 * Diário da República. Every step is joined to the law by an official id and carries its official document. On the initiative's page (/iniciativa/:id) with its heading, and
 * opened in place in a row of /leis and /em-discussao (`bare`), with links to its hearings on Audições. Nothing is shown when the file has none of these, or when it is missing.
 */
@Component({
  selector: 'vp-law-footprint',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, RouterLink, SourceChipComponent, InfoComponent, VoteBarComponent],
  template: `
    @if (view(); as v) {
      <section class="fp" [class.bare]="bare()" [attr.aria-labelledby]="bare() ? null : 'h-ouvidos'" [attr.aria-label]="bare() ? 'Quem foi ouvido' : null">
        @if (!bare()) {
          <vp-section-head id="h-ouvidos" title="Quem foi ouvido e o que mudou" [src]="v.items" srcTitle="Quem foi ouvido e o que mudou nesta iniciativa" />
        }
        <p class="fp-sum">
          @if (v.asked) { <span><b>{{ nf(v.asked) }}</b> {{ v.asked === 1 ? 'parecer pedido' : 'pareceres pedidos' }}</span> }
          @if (v.got) { <span><b>{{ nf(v.got) }}</b> {{ v.got === 1 ? 'recebido' : 'recebidos' }}</span> }
          @if (v.hearings) { <span><b>{{ nf(v.hearings) }}</b> {{ v.hearings === 1 ? 'audição' : 'audições' }}</span> }
          @if (v.audiences) { <span><b>{{ nf(v.audiences) }}</b> {{ v.audiences === 1 ? 'audiência' : 'audiências' }}</span> }
          @if (v.contributions) { <span><b>{{ nf(v.contributions) }}</b> {{ v.contributions === 1 ? 'contributo escrito' : 'contributos escritos' }}</span> }
          @if (v.amendments) { <span><b>{{ nf(v.amendments) }}</b> {{ v.amendments === 1 ? 'proposta de alteração' : 'propostas de alteração' }}</span> }
          @if (v.law) { <span><b>{{ v.law }}</b></span> }
          <vp-info label="Sobre esta pegada">{{ about }}</vp-info>
        </p>
        <ol class="fp-line">
          @for (s of v.steps; track s.key) {
            @if (s.committee && !s.same) { <li class="com">{{ s.committee }}</li> }
            <li [class]="'step ' + s.kind">
              <time [attr.datetime]="s.date">{{ ptDate(s.date) }}</time>
              <div class="step-body">
                <p class="step-k">{{ label(s.kind) }}@if (s.state) { <span class="state" [class.open]="s.state === 'Aberta'">{{ s.state === 'Aberta' ? 'Aberta até ' + ptDate(s.to) : s.state }}</span> }@if (s.committee) { <small>{{ s.committee }}</small> }</p>
                @if (s.kind === 'consulta') {
                  <p class="step-txt">@if (s.state === 'Terminada') { Esteve aberta à opinião de qualquer pessoa até {{ ptDate(s.to) }}. } @else { Qualquer pessoa pode enviar a sua opinião até {{ ptDate(s.to) }}. }</p>
                } @else if (s.kind === 'votacao' && s.vote) {
                  @let vt = s.vote;
                  <p class="step-txt"><span class="result" [class.ok]="vt.result === 'Aprovado'" [class.no]="vt.result === 'Rejeitado'">{{ vt.result ?? 'Sem resultado no ficheiro' }}</span>@if (vt.unanimous) { <span> por unanimidade</span> }</p>
                  @if (vt.positions) { <vp-vote-bar class="vbar" variant="parties" [positions]="vt.positions" [parties]="parties()" /> }
                } @else if (s.kind === 'diploma') {
                  <p class="step-who">{{ s.law }}</p>
                } @else if (s.docs) {
                  <ul class="docs">
                    @for (d of shownDocs(s); track d.url) {
                      <li><span class="doc-t">{{ d.title }}</span>
                        @if (d.spontaneous) { <span class="state">espontâneo</span> }
                        @if (d.parties) { @if (d.parties.length) { @for (pc of d.parties; track pc) { <span class="ptag"><i [style.background]="color(pc)"></i>{{ pc }}</span> } } @else { <span class="none">autor não indicado no título</span> } }
                        <a [href]="d.url" target="_blank" rel="noopener" class="pdf">{{ docLabel(s.kind) }} ↗<span class="sr-only"> (documento oficial, abre noutro separador)</span></a>
                      </li>
                    }
                  </ul>
                  @if (s.docs.length > SHOWN && !all().has(s.key)) { <vp-more mode="all" [shown]="SHOWN" [total]="s.docs.length" (more)="more(s.key)" /> }
                } @else if (s.kind === 'falta') {
                  <p class="step-txt">O ficheiro de atividades ainda não tem este registo.</p>
                } @else {
                  <p class="step-who">
                    @for (w of shownWho(s); track $index; let last = $last) {
                      <span>{{ w.name }}@if (w.url) { <a [href]="w.url" target="_blank" rel="noopener" class="pdf">Parecer ↗<span class="sr-only"> (documento oficial, abre noutro separador)</span></a> }</span>@if (!last) {<span class="sep" aria-hidden="true">·</span>}
                    }
                    @if (s.who.length > SHOWN && !all().has(s.key)) { <button type="button" class="link" (click)="more(s.key)">e mais {{ s.who.length - SHOWN }}</button> }
                  </p>
                  @if (s.subject) { <p class="step-txt">{{ s.subject }}</p> }
                }
                @if (s.page) { <a class="step-link" [href]="s.page" target="_blank" rel="noopener">{{ s.kind === 'consulta' && s.state === 'Aberta' ? 'Participar: página oficial' : s.kind === 'diploma' ? 'Diário da República' : 'Página oficial' }} ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a> }
              </div>
            </li>
          }
        </ol>
        @if (bare()) {
          <!-- On a phone: one row of buttons, short words, with the sources and the note that sat on the counts line. -->
          <p class="goes">
            @if (v.hearings) { <a [routerLink]="'/audicoes'" [queryParams]="{ ini: iniId() }"><span class="pc">{{ v.hearings === 1 ? 'A audição' : 'As ' + v.hearings + ' audições' }} desta lei em Audições ›</span><span class="ph">{{ v.hearings === 1 ? '1 audição' : v.hearings + ' audições' }} ›</span></a> }
            @if (v.audiences) { <a [routerLink]="'/audiencias'" [queryParams]="{ ini: iniId() }"><span class="pc">{{ v.audiences === 1 ? 'A audiência' : 'As ' + v.audiences + ' audiências' }} em Audiências ›</span><span class="ph">{{ v.audiences === 1 ? '1 audiência' : v.audiences + ' audiências' }} ›</span></a> }
            <a [routerLink]="['/iniciativa', iniId()]"><span class="pc">Página da iniciativa, com o texto e as votações ›</span><span class="ph">Página da iniciativa ›</span></a>
            <span class="ph src"><vp-info label="Sobre esta pegada">{{ about }}</vp-info></span>
          </p>
          <p class="strip-src"><vp-src [items]="v.items" title="Quem foi ouvido sobre esta lei" /></p>
        }
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .fp { display: grid; gap: 12px; }
    .fp-sum { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 16px; font-size: 14px; color: var(--muted); }
    .fp-sum b { color: var(--ink); font-size: 16px; font-weight: 600; }
    /* One dated line, oldest first: the date, a dot on the rule, the step. */
    .fp-line { list-style: none; margin: 0; padding: 0; display: grid; }
    .step { position: relative; display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 0 18px; padding: 0 0 14px; }
    .step::before { content: ''; position: absolute; left: 101px; top: 6px; bottom: -6px; width: 2px; background: var(--line); }
    .step:last-child::before { display: none; }
    .step::after { content: ''; position: absolute; left: 97px; top: 4px; width: 10px; height: 10px; border-radius: 50%; background: var(--rest); box-shadow: 0 0 0 3px var(--surface); }
    .step.parecer::after, .step.consulta::after { background: var(--green); }
    .step.audicao::after, .step.audiencia::after { background: var(--ink); }
    .step.contributo::after { background: var(--green-2); }
    .step.alteracao::after, .step.substituicao::after, .step.comparativo::after, .step.final::after, .step.redacao::after { background: var(--surface); outline: 2px solid var(--ink); outline-offset: -2px; }
    .step.votacao::after { background: var(--ink); border-radius: 2px; }
    .step.diploma::after { background: var(--green); width: 14px; height: 14px; left: 95px; top: 2px; }
    .docs { margin: 0; padding: 0; list-style: none; display: grid; gap: 4px; }
    .docs li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 14px; color: var(--ink); overflow-wrap: anywhere; }
    .doc-t { font-weight: 600; }
    .none { font-size: 13px; color: var(--muted); }
    .vbar { display: block; max-width: 560px; }
    .step.falta::after { background: var(--surface); outline: 2px solid var(--rest); outline-offset: -2px; }
    time { font-size: 13px; font-weight: 600; color: var(--muted); padding-top: 1px; font-variant-numeric: tabular-nums; }
    .step-body { display: grid; gap: 3px; min-width: 0; padding-left: 8px; }
    .step-k { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 13px; font-weight: 600; color: var(--muted); }
    .step-k small { font-weight: 400; }
    .state { padding: 1px 7px; border-radius: 4px; background: var(--band); color: var(--ink); font-size: 13px; }
    .state.open { background: var(--green); color: #fff; }
    .step-who { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink); line-height: 1.45; overflow-wrap: anywhere; }
    .step-who .sep { color: var(--muted); font-weight: 400; padding-inline: 5px; }
    .pdf { margin-left: 6px; font-size: 13px; font-weight: 600; white-space: nowrap; }
    .step-txt { margin: 0; font-size: 14px; line-height: 1.45; color: var(--muted); max-width: 70ch; overflow-wrap: anywhere; }
    .step-link { justify-self: start; font-size: 13px; font-weight: 600; }
    .link { margin-left: 6px; font: 600 14px var(--sans); color: var(--green); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .goes { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 18px; font-weight: 600; font-size: 14px; }
    .com, .ph { display: none; }
    @media (max-width: 560px) {
      .step { grid-template-columns: auto minmax(0, 1fr); align-items: baseline; gap: 4px 0; padding-left: 22px; }
      .step::before { left: 4px; top: 8px; }
      .step::after { left: 0; top: 5px; }
      .step.diploma::after { left: -2px; top: 3px; }
      .bare .step::after { box-shadow: 0 0 0 3px var(--band); }
      /* One line per step: the date in bold, then what happened; everything else full width under it. */
      .step-body { display: contents; }
      .step-body > :not(.step-k) { grid-column: 1 / -1; }
      time { font-size: 14px; color: var(--ink); padding: 0; }
      .step-k { font-size: 14px; font-weight: 400; color: var(--ink); }
      .step-k::before { content: '·'; padding-inline: 6px; color: var(--muted); }
      /* The committee once, over its run of steps, not in grey under every one. */
      .step-k small { display: none; }
      .com { display: block; position: relative; padding: 2px 0 10px 22px; font-size: 13px; font-weight: 600; color: var(--muted); line-height: 1.35; }
      .com::before { content: ''; position: absolute; left: 4px; top: 0; bottom: 0; width: 2px; background: var(--line); }
      .fp-line > .com:first-child::before { top: 8px; }
      .step-who { font-size: 14px; font-weight: 400; line-height: 1.5; }
      .step-txt { font-size: 14px; }
      .state.open { padding: 0; background: none; color: var(--green); font-weight: 600; }
      .fp-sum { gap: 2px 12px; font-size: 13px; }
      .fp-sum b { font-size: 15px; }
      .bare .fp-sum > :is(vp-src, vp-info) { display: none; }
      /* The way on: one row of buttons. */
      .goes { gap: 8px; }
      .goes .pc { display: none; }
      .goes .ph { display: inline; }
      .goes > a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 999px;
        background: var(--surface); font-size: 14px; text-decoration: none; }
      .goes > .src { display: inline-flex; align-items: center; gap: 10px; min-height: 44px; }
    }
  `
})
export class LawFootprintComponent {
  /** Official IniId. */
  readonly iniId = input.required<string>();
  /** Inside a row of /leis: no heading, the sources on the counts line, a link to the initiative's page. */
  readonly bare = input(false);
  private readonly file = toSignal(inject(InfluenceService).optional$);
  readonly nf = nf;
  readonly ptDate = ptDate;
  readonly SHOWN = SHOWN;
  readonly about = 'A pegada desta lei como os ficheiros do Parlamento a registam hoje: os pareceres que as comissões pediram e receberam, os contributos escritos, as audições e audiências cujo registo cita esta lei e a apreciação pública; depois, o que mudou no texto (propostas de alteração, texto de substituição, quadro comparativo, texto final), como votou cada grupo e o diploma publicado. Tudo ligado à lei pelo identificador oficial, cada passo com o documento oficial. Uma reunião que não cita a lei não aparece aqui. A lei do lobby (Lei n.º 5-A/2026) vai obrigar a publicar a pegada completa.';
  private readonly today = todayIso();

  readonly all = signal(new Set<string>());
  more(key: string): void { this.all.set(new Set(this.all()).add(key)); }
  shownWho(s: Step): Step['who'] { return this.all().has(s.key) ? s.who : s.who.slice(0, SHOWN); }
  label(k: Kind): string { return KIND[k]; }
  docLabel(k: Kind): string { return DOC[k] ?? 'Documento'; }
  shownDocs(s: Step): NonNullable<Step['docs']> { return this.all().has(s.key) ? s.docs! : s.docs!.slice(0, SHOWN); }
  readonly color = partyColor;
  readonly parties = computed(() => this.file()?.parties ?? []);

  readonly view = computed(() => {
    const f = this.file(), id = this.iniId();
    if (!f) return null;
    const steps: Step[] = [];
    // Opinions: one step per committee and day, asked and received apart.
    for (const o of f.opinions.filter(x => x.ini === id)) {
      for (const [kind, list] of [['pedido', o.asked], ['parecer', o.got]] as const) {
        const days = new Map<string, Step>();
        for (const e of list) {
          let s = days.get(e.date);
          if (!s) days.set(e.date, s = { key: `${kind}:${o.committee}:${e.date}`, date: e.date, kind, committee: o.committee, who: [] });
          s.who.push({ name: e.who, url: (e as { url?: string }).url });
        }
        steps.push(...days.values());
      }
    }
    const hearings = (kind: 'audicao' | 'audiencia') => (kind === 'audicao' ? f.audicoes : f.audiencias).filter(r => r.ini.includes(id));
    for (const kind of ['audicao', 'audiencia'] as const) for (const r of hearings(kind)) {
      steps.push({ key: `${kind}:${r.id}`, date: r.date, kind, committee: r.c ? f.committees[r.c] ?? null : null,
        who: r.who.map(name => ({ name })), subject: r.subject, page: hearingUrl(kind, r.id), state: r.status && r.status !== 'Concedida' ? r.status : undefined });
    }
    for (const u of f.unmatched[id] ?? []) steps.push({ key: `falta:${u.kind}:${u.id}`, date: u.date, kind: 'falta', committee: null, who: [], page: hearingUrl(u.kind, u.id) });
    const consultations = f.consultations.filter(c => c.ini === id);
    for (const c of consultations) steps.push({ key: `consulta:${c.from}`, date: c.from, kind: 'consulta', committee: c.committee, who: [], state: consultationState(c.from, c.to, this.today), to: c.to, page: f.initiatives[id]?.url });
    const o = f.outcome?.[id] ?? {};
    // Written contributions and amendments: one step per day each.
    const byDay = (kind: Kind, list: { date: string | null; title: string; url: string; parties?: string[]; spontaneous?: boolean }[]) => {
      const days = new Map<string, Step>();
      for (const x of list) {
        const k = x.date ?? '';
        let st = days.get(k);
        if (!st) days.set(k, st = { key: kind + ':' + k, date: x.date, kind, committee: null, who: [], docs: [] });
        st.docs!.push({ title: x.title, url: x.url, parties: x.parties, spontaneous: x.spontaneous });
      }
      steps.push(...days.values());
    };
    byDay('contributo', o.contributions ?? []);
    byDay('alteracao', (o.changes ?? []).filter(c => c.kind === 'alteracao'));
    // The other documents of the text (substitute text, before/after table, final text), each its own step.
    for (const c of (o.changes ?? []).filter(x => x.kind !== 'alteracao')) {
      steps.push({ key: c.kind + ':' + c.url, date: c.date, kind: c.kind, committee: null, who: [], docs: [{ title: c.title, url: c.url }] });
    }
    // On the initiative's page the Percurso above already draws every vote: the footprint does not repeat them there.
    if (this.bare()) for (const vt of o.votes ?? []) steps.push({ key: 'votacao:' + vt.id + ':' + vt.phase, date: vt.date, kind: 'votacao', committee: vt.phase, who: [], vote: vt });
    const law = o.diploma ? o.diploma.type + ' n.º ' + o.diploma.number : undefined;
    if (o.diploma?.date) steps.push({ key: 'diploma', date: o.diploma.date, kind: 'diploma', committee: null, who: [], law, page: o.diploma.url ?? undefined });
    if (!steps.length) return null;
    steps.sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9') || a.key.localeCompare(b.key));
    steps.forEach((s, i) => s.same = !!s.committee && s.committee === steps[i - 1]?.committee);

    const opinions = f.opinions.filter(x => x.ini === id);
    const asked = opinions.reduce((s, o) => s + o.asked.length, 0), got = opinions.reduce((s, o) => s + o.got.length, 0);
    const nH = hearings('audicao').length, nA = hearings('audiencia').length, nU = (f.unmatched[id] ?? []).length;
    const items: ReceiptItem[] = [
      ...(consultations.length ? [{ label: 'Apreciação pública', value: consultations.map(c => `${ptDate(c.from)} a ${ptDate(c.to)}`).join('; '), src: f.src.consultations }] : []),
      ...(opinions.length ? [{ label: 'Pedidos de parecer', value: nf(asked), src: f.src.opinions }, { label: 'Pareceres recebidos', value: nf(got), src: f.src.opinions }] : []),
      ...(nH ? [{ label: 'Audições que citam esta iniciativa', value: nf(nH), src: f.src.audicoes }] : []),
      ...(nA ? [{ label: 'Audiências que citam esta iniciativa', value: nf(nA), src: f.src.audiencias }] : []),
      ...(nU ? [{ label: 'Audições ou audiências ainda sem registo no ficheiro Atividades', value: nf(nU), src: f.src.audicoes }] : []),
      ...(o.contributions?.length ? [{ label: 'Contributos escritos', value: nf(o.contributions.length), src: f.src.contributions }] : []),
      ...(o.changes?.length ? [{ label: 'Documentos de alteração do texto', value: nf(o.changes.length), src: f.src.changes }] : []),
      ...(o.votes?.length && this.bare() ? [{ label: 'Votações em plenário', value: nf(o.votes.length), src: f.src.votes }] : []),
      ...(law ? [{ label: 'Diploma publicado', value: law + (o.diploma?.date ? ', ' + ptDate(o.diploma.date) : ''), src: f.src.diplomas }] : [])
    ];
    const amendments = (o.changes ?? []).filter(c => c.kind === 'alteracao' || c.kind === 'substituicao').length;
    return { steps, asked, got, hearings: nH, audiences: nA, contributions: o.contributions?.length ?? 0, amendments, law, items };
  });
}
