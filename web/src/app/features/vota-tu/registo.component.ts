import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesService } from '../../core/data/parties.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { RegistoService } from '../../core/reader/registo.service';
import { RegistoAns, RegistoVia, toSeatAnswers } from '../../core/reader/registo-rules';
import { VotesService } from '../../core/data/votes.service';
import { HemicycleComponent } from '../home/hemicycle.component';
import { RULE_SEAT, countsAgainst, disagreements, seatOf } from './scoring';
import { Law, buildVotaTuData } from './vota-tu-data';
import { shareSeatCard } from './seat-card';
import { partyColor } from '../../core/site/party-colors';
import { dateNum } from '../../core/format';

/** The rule texts, word for word from docs/arquivo/plano-percurso-voto.md (R2 and R6). */
export const RULE_COUNTS = 'Contagem simples sobre as leis do teu registo com resultado na generalidade: «passava» = disseste concordo; «passou» = resultado oficial. Os partidos listados são os que mais vezes votaram ao contrário de ti nessas leis.';

const ANSWER: Record<RegistoAns, string> = { F: 'Concordo', A: 'Abstenção', C: 'Discordo' };
const POSITION: Record<string, string> = { F: 'a favor', C: 'contra', A: 'absteve-se' };
const VIA: Record<RegistoVia, string> = { percurso: 'percurso', funil: 'jogo', cartas: 'jogo', dia: 'semana', duo: 'a dois' };
const PAGE = 30;

interface Row { law: Law; a: RegistoAns; at: string; via: string }

/**
 * O meu registo: the voting record kept in this browser, read back to the reader: their seat, their Parliament against the real
 * one, where they disagree with the seat's party and every vote. Nothing is sent; the JSON is built here. Empty without a record.
 */
@Component({
  selector: 'vp-registo',
  standalone: true,
  imports: [RouterLink, HemicycleComponent, CheckedTagComponent],
  templateUrl: './registo.component.html',
  styleUrl: './registo.component.css'
})
export class RegistoComponent {
  readonly registo = inject(RegistoService);
  private readonly votes = toSignal(inject(VotesService).file$);
  private readonly partiesFile = toSignal(inject(PartiesService).file$);
  private readonly robots = noIndex();
  private readonly title = pageTitle(() => 'O meu registo');

  readonly ruleSeat = RULE_SEAT;
  readonly ruleCounts = RULE_COUNTS;
  readonly checkedFiles = computed(() => [this.votes(), this.partiesFile()]);

  readonly pool = computed(() => {
    const v = this.votes(), p = this.partiesFile();
    return v && p ? buildVotaTuData(v, p, () => null) : null;
  });
  /** The record joined to the pool; votes no longer in it are left out. */
  private readonly answered = computed(() => { const d = this.pool(); return d ? this.registo.answered(d.all) : []; });
  private readonly codes = computed(() => (this.partiesFile()?.parties ?? []).filter(p => p.inParliament).map(p => p.code));

  /** The seat: from the snapshot stored with each answer, so it is the same one the home page shows. */
  readonly seat = computed(() => seatOf(this.codes(), toSeatAnswers({ v: 1, votes: this.registo.votes() })));
  /** Shown directly on this page: the reader came here on purpose. */
  readonly you = computed(() => { const s = this.seat(); return { code: s.measurable ? s.code : null, label: 'tu' }; });

  readonly versus = computed(() => {
    const d = this.pool(), a = this.answered();
    if (!d || !a.length) return null;
    return {
      n: a.length,
      yes: a.filter(x => x.a === 'F').length,
      real: a.filter(x => x.law.res === 'Aprovado').length,
      wanted: a.filter(x => x.a === 'F' && x.law.res === 'Rejeitado').length,
      unwanted: a.filter(x => x.a === 'C' && x.law.res === 'Aprovado').length,
      wantedBy: countsAgainst(d.parties, a, 'wanted'),
      unwantedBy: countsAgainst(d.parties, a, 'unwanted')
    };
  });

  readonly disagree = computed(() => {
    const s = this.seat();
    return s.measurable && s.code ? disagreements(s.code, this.answered()).slice(0, 5) : [];
  });

  /** Every vote, newest first by the law's own date. */
  readonly rows = computed<Row[]>(() => {
    const rec = this.registo.votes();
    return this.answered().map(x => ({ law: x.law, a: x.a as RegistoAns, at: rec[x.law.id].at, via: VIA[rec[x.law.id].via] ?? 'jogo' }))
      .sort((x, y) => y.law.date.localeCompare(x.law.date) || y.law.id.localeCompare(x.law.id));
  });
  readonly shownCount = signal(PAGE);
  readonly shown = computed(() => this.rows().slice(0, this.shownCount()));
  more(): void { this.shownCount.update(n => n + PAGE); }

  readonly sentence = computed(() => {
    const s = this.seat();
    if (s.measurable) return `O teu lugar é ao lado de ${s.code}: ${s.pct}% de votos iguais em ${s.n} leis.`;
    if (s.reason === 'poucos') return `Votaste em ${s.n} ${s.n === 1 ? 'lei' : 'leis'}. A partir de 10, tens lugar.`;
    return `${s.n} leis. O teu lugar ainda está por decidir: ${s.reason === 'empate' ? 'dois partidos empatados' : 'menos de 5 pontos entre os dois primeiros'}.`;
  });

  readonly answerWord = (a: string) => ANSWER[a as RegistoAns] ?? a;
  readonly positionWord = (p: string | null | undefined) => (p && POSITION[p]) || 'sem posição';
  readonly ptDate = dateNum;
  readonly counts = (l: { p: string; n: number }[]) => l.map(x => `${x.p} ${x.n}`).join(', ');

  /** The parties of the chart, for the seat card (same order and colours as the home chart). */
  private readonly cardParties = computed(() => (this.partiesFile()?.parties ?? []).filter(p => p.inParliament && p.seats.value > 0).map(p => ({ code: p.code, seats: p.seats.value, color: partyColor(p.code) })));
  /** The seat as an image (9:16) to share or save; made in the browser, nothing is sent. */
  shareSeat(): void { const s = this.seat(); void shareSeatCard({ parties: this.cardParties(), code: s.measurable ? s.code : null, pct: s.pct, n: s.n }); }

  // Os meus dados
  readonly confirming = signal(false);
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => { if (this.timer) clearTimeout(this.timer); });
  }

  /** The record joined to titles and links, built in the browser and handed to the reader as a file: nothing is sent anywhere. */
  download(): void {
    const byId = new Map((this.pool()?.all ?? []).map(l => [l.id, l]));
    const votos = Object.entries(this.registo.votes()).map(([id, v]) => {
      const l = byId.get(id);
      return { id, titulo: l?.title ?? null, iniciativa: l?.num ?? null, ligacao: l?.link ?? null, resultado: l?.res ?? null, data_da_votacao: l?.date ?? null, resposta: v.a, respondido_em: v.at, origem: v.via, posicao_dos_partidos: v.pos ?? null };
    });
    const blob = new Blob([JSON.stringify({ fonte: 'relator.pt, o meu registo (guardado só neste navegador)', votos }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'o-meu-registo-relator.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /** Two taps: the first asks, the second deletes; the question lapses after 4 s. */
  erase(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (!this.confirming()) {
      this.confirming.set(true);
      this.timer = setTimeout(() => { this.confirming.set(false); this.timer = null; }, 4000);
      return;
    }
    this.confirming.set(false);
    this.registo.clear();
    // «Apagar tudo» means everything Vota tu keeps in this browser, not only the record: the caderneta (each game's last result), the district, the day of the last answer and the proposals the retired «Caso aberto» game dealt (its key is kept: old browsers still hold it).
    for (const key of ['relator.votaTu.seen', 'relator.votaTu.ideias', 'relator.votaTu.dizSeen']) { try { sessionStorage.removeItem(key); } catch { /* blocked: nothing was stored */ } }
    for (const key of ['relator.votaTu.seen', 'relator.votaTu.caderneta', 'relator.votaTu.circulo', 'relator.votaTu.visto', 'relator.votaTu.quem', 'relator.votaTu.percurso']) { try { localStorage.removeItem(key); } catch { /* blocked: nothing was stored */ } }
  }
}
