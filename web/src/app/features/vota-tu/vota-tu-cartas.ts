import { Law } from './vota-tu-data';
import { Ans, Answered, Arg, Tb, has } from './vota-tu-types';
import { Game, Shared } from './vota-tu-shared';
import * as scoring from './scoring';
import { createFunil } from './vota-tu-funil';

type Funil = ReturnType<typeof createFunil>;

/* Game 2 · Cartas: swipe ten laws, see which parties pile up with you. */
export function createCartas(S: Shared, funil: Funil): Game {
  const { endScreen, endButtons, shownLine, UNITS, GROUPS_OF, ptsSum, nameOf, colorOf, PICKS, inPick, inPicks, ALL, byDate, shuffled, POOL_RULE, balanced, pts, scoreOf, rankOf, shortlist, isTie, countsLine, esc, list, separating, recap, dots, ruleBox, rankBox, resetAnim, anim, swipeCard, swipeButtons, bindSwipe, flipIn, backFace, saveCad, record, sameAnswer, closeNote, splits, bar, toast, render, go } = S;

  type KStep = 'decks' | 'play' | 'hand';
  interface KState { step: KStep; deck: string | null; cards: Law[]; i: number; ans: Answered[]; rev: boolean; justRev: boolean; dbl: boolean; joker: number; tb: Tb | null }
  /** «O que queres mudar?» (life cards or themes, none = every theme): every deck deals the reader's themes first. Kept across decks. */
  const I = S.freshImporta();
  const mine = S.importaHas(I);
  const DECKS: { id: string; name: string; note: string; cards: () => Law[] }[] = [
    { id: 'recentes', name: 'As mais recentes', note: 'as votações mais recentes', cards: () => balanced(ALL, 10, mine) },
    {
      id: 'temas', name: 'Um de cada tema', note: 'a mais recente de cada assunto dos seis temas', cards: () => {
        let a = 0, r = 0;
        // The sub-themes of the six themes (a theme with one sub-theme counts as one), the 10 with most laws; the reader's own first.
        const own = (key: string): boolean => (!I.themes.length && !I.life.length) || ALL.some(l => inPick(key, l) && mine(l));
        const subs = PICKS.flatMap(t => t.subs.length ? t.subs : [t]).filter(s => s.count).sort((x, y) => Number(own(y.key)) - Number(own(x.key)) || y.count - x.count).slice(0, 10);
        return subs.map(s => {
          const all = ALL.filter(l => inPick(s.key, l)).sort(byDate), fresh = all.filter(l => !S.SEEN.has(l.id)), ls = fresh.length ? fresh : all, want = a < r ? 'Aprovado' : 'Rejeitado';
          const l = ls.find(x => x.res === want) || ls[0]; if (l.res === 'Aprovado') a++; else r++; return l;
        });
      }
    },
    { id: 'divididas', name: 'As mais divididas', note: 'só leis com pelo menos 3 partidos a favor e 3 contra', cards: () => { const ok = ALL.filter(l => { const v = Object.values(l.pos); return Math.min(v.filter(x => x === 'F').length, v.filter(x => x === 'C').length) >= 3; }); return balanced(shuffled(ok).slice(0, Math.max(30, Math.round(ok.length * 0.6))), 10, mine); } }
  ];
  const RULE_K = 'Baralhos (se escolheres o que queres mudar, cada baralho dá primeiro leis desses temas; jogam só as candidaturas com quem escolheste jogar): «As mais recentes» pela regra de escolha; «Um de cada tema», a mais recente de cada um dos 10 assuntos dos seis temas do site (cada assunto é uma ou duas comissões do Parlamento) com mais leis votadas, alternando aprovadas e rejeitadas; «As mais divididas», só leis com pelo menos 3 partidos a favor e 3 contra, pela regra de escolha, entre uma amostra sorteada (60%) dessas leis, para não saírem sempre as mesmas. Cada camada de uma pilha é 1 ponto, a regra de todos os jogos e do Percurso: votou como tu = 2; absteve-se = 1; votou ao contrário = 0; quem propôs a lei conta 2 vezes; «Abstenho-me» e «Não sei» não contam. O joker «Conta a dobrar» duplica uma carta, uma vez por baralho. Mão: as 5 pilhas com maior percentagem. Empate com a 5.ª: uma carta de desempate, uma lei que divide os empatados; se continuarem empatados, entram todos. A mão precisa de pelo menos 5 cartas a que respondeste concordo ou discordo.';
  const freshK = (): KState => ({ step: 'decks', deck: null, cards: [], i: 0, ans: [], rev: false, justRev: false, dbl: false, joker: 1, tb: null });
  let K = freshK();
  const deckFacts = (cards: Law[]) => { const a = cards.filter(l => l.res === 'Aprovado').length; return `${a} aprovadas · ${cards.length - a} rejeitadas`; };
  const realCount = () => K.ans.filter(x => x.a === 'F' || x.a === 'C').length;

  const Cartas = {
    /** Scoreboard: one column per party, in seat order, growing with its points. "+n" over the parties the last card scored. */
    piles(showLead = true): string {
      const sc = scoreOf(K.ans), r = rankOf(K.ans), lead = r[0].pct;
      const leaders = lead === null ? [] : r.filter(x => x.pct === lead).map(x => x.p);
            const last = K.step === 'play' && K.rev ? K.ans[K.i] : null;
      const plus = (p: string) => { if (!last || last.a === 'skip') return ''; const v = (ptsSum(last.a, last.law.pos[p])?.s ?? 0) * (S.authorOf(last.law).includes(p) ? 3 : 1); return v ? `<span class="plus">+${v * (last.double ? 2 : 1)}</span>` : ''; };
      return `<div class="piles"><div class="piles-h"><span>Acordo contigo</span><b>${!leaders.length || !showLead ? 'Desliza a primeira carta' : leaders.length <= 2 ? `À frente: ${leaders.map(esc).join(' e ')}` : `Empate: ${leaders.length} partidos`}</b></div>
        <div class="prow">${UNITS.map(p => `<div class="pile ${leaders.includes(p) && leaders.length <= 2 ? 'lead' : ''}" title="${esc(nameOf(p))}">${plus(p)}<span class="v">${shownLine(sc[p])}</span>
          <div class="pst"><i ${anim('k' + p, { height: (sc[p].pct ?? 0) + '%', '--c': colorOf(p) })}></i></div><b>${esc(p)}</b></div>`).join('')}</div>
        ${K.step !== 'play' || K.i === 0 ? '<p class="piles-f">Percentagem dos pontos possíveis: votou como tu = 2, absteve-se = 1, ao contrário = 0; quem propôs a lei conta 2 vezes. «Abstenho-me» e «Não sei» não contam.</p>' : ''}</div>`;
    },
    decks(): string {
      return `<div class="scr">${S.fieldPicker()}${S.importa(I, 'k-', { optional: true })}<h2 class="vt-ask">Escolhe um baralho</h2><p class="muted small">Leis reais. Desliza: direita concordas, esquerda discordas, cima abstens-te, baixo não sabes.</p>
        <div class="decks">${[...DECKS].sort((a, b) => (b.id === 'divididas' ? 1 : 0) - (a.id === 'divididas' ? 1 : 0)).map(dk => { const c = dk.cards(); return `<button class="dk" data-act="deck" data-arg="${dk.id}" ${S.fieldReady() ? '' : 'disabled'}><span class="stack"><i></i><i></i><i><span>${c.length}</span></i></span><b>${dk.name}</b><small class="s">${dk.note}</small><small class="s">${deckFacts(c)}</small></button>`; }).join('')}</div></div>`;
    },
    play(): string {
      const law = K.cards[K.i], n = K.cards.length, a = K.ans[K.i];
      const isTb = K.tb && K.tb.law === law, deck = DECKS.find(dk => dk.id === K.deck)?.name ?? '';
      return `<div class="scr mesa"><aside class="ml"><span class="mini-deck" aria-hidden="true"><i></i><i></i><i>${n - K.i}</i></span><b>${esc(deck)}</b><span class="small">${isTb && K.tb ? `Carta de desempate · ${K.tb.parties.length} partidos empatados` : `Carta ${K.i + 1} de ${n}`}</span><span class="small">Joker: ${K.dbl ? 'usado nesta carta' : K.joker ? '1 por usar' : 'gasto'}</span></aside><div class="mc">${isTb && K.tb ? `<p class="tb-k">Carta de desempate</p><p class="small muted">${list(K.tb.parties)} estavam empatados a ${K.tb.pct}% no limite da mão (o 5.º lugar). Esta lei divide-os. Conta como as outras.</p>` : ''}<div class="q-top"><b>${isTb ? 'Mais uma carta' : `${K.i + 1} de ${n}`}</b>${dots(n, K.i, K.rev)}</div>
        ${swipeCard(law, { rev: K.rev, justRev: K.justRev, back: K.rev ? backFace(law, a) : '', last: K.i + 1 >= n, x2: K.dbl })}
        ${K.rev ? `<button class="btn primary wide" data-act="next">${K.i + 1 < n ? 'Próxima carta' : 'Ver a tua mão'}</button>` :
          `${swipeButtons()}<div class="ans-row"><button class="link" data-act="ans" data-arg="skip">Não sei</button>
           <button class="joker" data-act="dbl" aria-pressed="${K.dbl}" ${!K.joker && !K.dbl ? 'disabled' : ''}>Joker: conta a dobrar${K.dbl ? ' · usado nesta' : K.joker ? ' · 1' : ' · gasto'}</button></div>${K.i === 0 || K.dbl ? '<p class="small muted">Joker: a resposta a esta carta conta a dobrar. Só um por baralho.</p>' : ''}`}
        </div><aside class="mr">${this.piles()}</aside></div>`;
    },
    hand(): string {
      const counted = realCount();
      if (counted < 5) return `<div class="scr"><div class="dec"><h2>Ainda não dá para uma mão</h2><p class="dec-next">Só ${counted} cartas com concordo ou discordo. Precisamos de pelo menos 5 para a mão dizer alguma coisa.</p>
        <button class="btn primary wide" data-act="restart">Outro baralho</button>${ruleBox(RULE_K)}</div></div>`;
      const s = shortlist(K.ans), top = [...s.top, ...s.tied], sc = scoreOf(K.ans), said = K.ans.filter(x => x.a !== 'skip');
      // The same count as the sentence under the hand: on the cards the reader answered concordo or discordo, how often the party voted like them, abstained, or the other way (not «a favor»: that counted the party's own vote, whatever the reader said).
      const wrote = (p: string) => said.filter(x => S.authorOf(x.law).includes(p)).length;
      const facts = (p: string) => GROUPS_OF(p).map(g => { const sd = said.filter(x => x.a !== 'A' && has(x.law.pos[g])); const c = (v: number) => sd.filter(x => pts(x.a, x.law.pos[g]) === v).length; return `${GROUPS_OF(p).length > 1 ? `${g}: ` : ''}${c(2)} como tu · ${c(1)} abst. · ${c(0)} ao contrário em ${sd.length} cartas`; }).join(' | ') + (wrote(p) ? ` · propôs ${wrote(p)} (contam ${scoring.AUTHOR_WEIGHT} vezes)` : '');
      const lead = (() => { const sd = K.ans.filter(x => x.a !== 'skip' && has(x.law.pos[top[0]])); const same = sd.filter(x => pts(x.a, x.law.pos[top[0]]) === 2).length, opp = sd.filter(x => pts(x.a, x.law.pos[top[0]]) === 0).length; return `${esc(top[0])} votou como tu em ${same} de ${sd.length} cartas e ao contrário em ${opp}.`; })();
      const flat = sameAnswer(K.ans);
      const hand = `<ul class="hand-list">${top.map((p, k) => `<li style="--c:${colorOf(p)};--w:${sc[p].pct ?? 0}%;--k:${k}"><b>${esc(p)}</b><span class="nm">${esc(nameOf(p))}</span><span class="pc2">${shownLine(sc[p])}</span><span class="hb"><i></i></span><small>${facts(p)}</small></li>`).join('')}</ul>`;
      return `<div class="scr">${endScreen({
        sentence: `<p class="dec-k">Isto decidiu</p><h2 style="font-size:28px">${flat ? 'Sem mão: deste a mesma resposta a tudo' : `A tua mão: as ${top.length} que mais votaram como tu`}</h2>${flat ? '' : `<p class="dec-next"><b>${list(top)}</b></p>`}`,
        picture: flat ? '' : hand,
        why: flat ? flat : `<p class="note">${lead}</p>${closeNote(K.ans, top)}`,
        buttons: endButtons({ act: 'toFunil', label: 'Jogar outro jogo: leva esta mão ao Funil' }, 'restart'),
        more: `${flat ? hand : ''}${isTie(s) ? `<p class="note">Empatados a ${s.pct}%: ${list(s.tied)}. Entram todos.</p>` : ''}${countsLine(K.ans, [], K.tb ? ' A última foi a carta de desempate.' : '')}${top.length > 1 ? separating(K.ans, top[0], top[1], true) : ''}${recap()}${rankBox(K.ans, top, 'Todas as pilhas')}${ruleBox(RULE_K + ' ' + POOL_RULE)}`
      })}</div>${this.piles()}`;
    },
    view(): string {
      const step = K.step === 'decks' ? 'Baralhos' : K.step === 'play' ? DECKS.find(dk => dk.id === K.deck)?.name ?? '' : 'A tua mão';
      const body = K.step === 'decks' ? this.decks() : K.step === 'play' ? this.play() : this.hand();
      return bar('Cartas', step) + body + toast();
    },
    act(a: string, arg: Arg): void {
      const before = K.step + K.i;
      if (K.step === 'decks' && S.importaAct(I, a, arg, 'k-')) { render(false); return; }
      switch (a) {
        case 'field': case 'field-all': if (K.step === 'decks') S.fieldAct(a, arg); break;
        case 'deck': if (!S.fieldReady()) break; K.deck = String(arg); K.cards = DECKS.find(dk => dk.id === arg)?.cards() ?? []; K.i = 0; K.ans = []; K.joker = 1; K.dbl = false; K.step = 'play'; break;
        case 'dbl': if (K.rev) return; if (K.dbl) { K.dbl = false; K.joker++; } else if (K.joker) { K.dbl = true; K.joker--; } break;
        case 'ans': if (K.rev) return; K.ans[K.i] = { law: K.cards[K.i], a: arg as Ans, double: K.dbl && arg !== 'skip' }; if (K.dbl && arg === 'skip') K.joker++; K.rev = true; K.justRev = true; break;
        case 'next':
          K.rev = false; K.dbl = false; K.i++;
          if (K.i >= K.cards.length && !K.tb && realCount() >= 5) {
            const s = shortlist(K.ans), u = new Set(K.cards.map(l => l.id));
            const law = isTie(s) ? balanced(ALL.filter(l => !u.has(l.id) && splits(l, s.tied)), 1, () => true)[0] : null;
            if (law) { K.tb = { law, parties: s.tied, pct: s.pct }; K.cards.push(law); break; }
          }
          if (K.i >= K.cards.length) {
            K.step = 'hand';
            const s = shortlist(K.ans);
            record(K.ans, 'cartas');
            if (realCount() >= 5) { saveCad('cartas', `a tua mão: ${[...s.top, ...s.tied].join(' · ')}`); saveCad('cartasP', [...s.top, ...s.tied]); }
          }
          break;
        case 'restart': K = freshK(); resetAnim(); break;
        case 'toFunil': {
          const s = shortlist(K.ans), top = [...s.top, ...s.tied];
          funil.begin('cartas', { ans: K.ans.map(x => ({ ...x })), q: K.cards.slice(), top }, `Vêm da tua mão: ${list(top)}.`);
          go('funil'); return;
        }
      }
      render(before !== K.step + K.i);
    },
    after(): void {
      if (K.step !== 'play') return;
      if (flipIn(K)) return;
      bindSwipe(v => this.act('ans', v));
    }
  };

  return Cartas;
}
