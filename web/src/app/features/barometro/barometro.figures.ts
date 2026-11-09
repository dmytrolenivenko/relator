import { BarometroFile } from '../../core/models/derived.models';
import { MiniViz } from '../../shared/mini-viz.component';
import { MONTHS, dec, eurM, eurN, isAll, nf, pct, ptDate, share } from './barometro.util';

export type FigureId = 'B1' | 'B2' | 'B3' | 'B4' | 'B6' | 'B7' | 'B8' | 'B9' | 'B10' | 'B11' | 'B12' | 'B13' | 'B14' | 'B15' | 'B16';

/** The figures in page order: the id, its address (?figura=b1), a name of a few words, and one line on what it measures. (B5 was dropped.) */
export const FIGURES: { id: FigureId; slug: string; name: string; about: string }[] = [
  { id: 'B1', slug: 'b1', name: 'A parede dos 20 mil', about: 'Contratos logo abaixo e logo acima de cada valor redondo.' },
  { id: 'B2', slug: 'b2', name: 'Sem concurso: contratos e valor', about: 'Que parte se compra sem concurso, em número e em euros.' },
  { id: 'B3', slug: 'b3', name: 'Contratos pequenos e gigantes', about: 'Muitos contratos pequenos, poucos de um milhão ou mais.' },
  { id: 'B4', slug: 'b4', name: 'Meses de pico por categoria', about: 'Os meses em que uma categoria assina muito mais do que é costume.' },
  { id: 'B6', slug: 'b6', name: 'Serviços que terminaram', about: 'O que veio depois: novo contrato, e com que fornecedor.' },
  { id: 'B7', slug: 'b7', name: 'Um só concorrente', about: 'Procedimentos a que só uma empresa concorreu.' },
  { id: 'B8', slug: 'b8', name: 'Tempo até publicar', about: 'Dias entre a decisão, a assinatura e a publicação.' },
  { id: 'B9', slug: 'b9', name: 'Acordos-quadro e critérios ecológicos', about: 'Compras centralizadas, acordos-quadro e critérios ecológicos.' },
  { id: 'B10', slug: 'b10', name: 'Preço mudou depois de assinar', about: 'Contratos cujo preço mudou depois de assinados.' },
  { id: 'B11', slug: 'b11', name: 'Publicados com atraso', about: 'Quantos só são publicados depois do fim do ano ou do fim previsto.' },
  { id: 'B12', slug: 'b12', name: 'Quando os contratos mudam', about: 'Dias até à primeira modificação e prazos que mudaram.' },
  { id: 'B13', slug: 'b13', name: 'Desconto sobre o preço base', about: 'O desconto sobre o preço base, por número de concorrentes indicados.' },
  { id: 'B14', slug: 'b14', name: 'Contratos a terminar nos próximos anos', about: 'O preço total dos contratos que ainda estão a decorrer.' },
  { id: 'B16', slug: 'b16', name: 'Como se escolhe o vencedor', about: 'Contratos escolhidos só pelo preço ou por vários fatores, em número e em valor.' },
  { id: 'B15', slug: 'b15', name: 'Municípios antes das eleições', about: 'Contratos dos municípios antes das eleições autárquicas e nos mesmos dias de outros anos.' }
];

/**
 * The six figures Concorrência shows first, in this order: the four that answer "is there competition?" (and that the chart's
 * columns open), then price rises after signing and the size of contracts (QA audit 30 Oct 2026: the others answer other
 * questions). The other eight fold under one "Mais gráficos" at the end; ?figura= still opens them there.
 */
export const STRONG: FigureId[] = ['B2', 'B7', 'B1', 'B13', 'B10', 'B3'];

/** The figures that can be embedded (/barometro/embed/:id): the one list the embed page and the "Incorporar" link both read. */
export const EMBEDDABLE = ['b1', 'b2', 'b3', 'b4', 'b10'] as const;
export const isEmbeddable = (slug: string): boolean => (EMBEDDABLE as readonly string[]).includes(slug);

/**
 * The legal values B1's wall sits at, said plainly (no quote: the article's text is not in the repo). B1 is an observation: it
 * shows where contracts bunch, never why.
 */
export const WALL_LAW = 'Pelo Código dos Contratos Públicos, 20 000 € é o valor até ao qual se pode comprar bens e serviços por ajuste direto (30 000 € em obras); acima disso, até 75 000 €, a consulta prévia (150 000 € em obras).';

/**
 * A figure's headline: the number (`big`), a label of a few words that names its period (`short`), the sentence behind its (i)
 * that names the base of every share (`info`), the longer sentence (`text`, searched) and a small chart.
 */
export interface Headline { big: string; short: string; info: string; text: string; viz: MiniViz | null; }

/** The year a card speaks of: the last full year when the figure has it, otherwise its newest. */
export const yearOf = (years: number[]): number => years.includes(2025) ? 2025 : years.at(-1) ?? 2025;
/** A run of years as the site writes it: "2025–26"; one year alone. */
export const span = (years: number[]): string => years.length > 1 ? `${years[0]}–${String(years.at(-1)).slice(2)}` : String(years[0] ?? '');
const days = (n: number): string => `${nf(n)} ${n === 1 ? 'dia' : 'dias'}`;

/** Has the file any data for this figure (an empty one is not drawn and gets no card). */
export function hasFigure(file: BarometroFile, id: FigureId): boolean {
  const i = file.items[id] as { values?: unknown[]; rows?: unknown[]; divisions?: unknown[]; cells?: unknown[]; elections?: unknown[] } | undefined;
  return !!i && !!(i.values?.length || i.rows?.length || i.divisions?.length || i.cells?.length || i.elections?.length);
}

/** "+15,5%" / "−3,0%": a change between two counts, signed; "—" when there is nothing to compare. */
export const growth = (now: number, before: number): string => before > 0 ? `${now >= before ? '+' : '−'}${dec(Math.abs(100 * (now / before - 1)))}%` : '—';
/**
 * B15's baseline: the election window against the same days a year earlier (`now`), and that year against the year before it
 * (`before`, a year with no local election). Null without the three windows (back 0, 1 and 2).
 */
export function electionGrowth(w: { back: number; contracts: number }[]): { now: string; before: string } | null {
  const at = (k: number) => w.find(x => x.back === k)?.contracts;
  const [a, b, c] = [at(0), at(1), at(2)];
  return a != null && b != null && c != null ? { now: growth(a, b), before: growth(b, c) } : null;
}

/** The number and the words on a figure's row: the same counts as the figure itself, never a new one. */
/** Contract types in a few words (the file names them as the law does). */
export const TYPE_SHORT: Record<string, string> = { goods: 'Bens', services: 'Serviços', works: 'Obras' };

export function headline(file: BarometroFile, id: FigureId): Headline | null {
  const it = file.items;
  switch (id) {
    case 'B1': {
      const b = it.B1, y = yearOf(b.years), f = b.headline.family, l = b.headline.level;
      const cell = (lvl: number) => b.values.find(v => v.family === f && v.year === y && v.level === lvl);
      const c = cell(l);
      if (!c) return null;
      const max = Math.max(1, ...b.levels.flatMap(lvl => { const x = cell(lvl); return x ? [x.below, x.above] : []; }));
      return {
        big: nf(c.below),
        short: `logo abaixo de ${nf(l / 1000)} mil €, ${y}`,
        info: `Contratos por ajuste direto de ${y} (também os ao abrigo de acordos-quadro) entre 95% e 100% de ${eurN(l)}: ${nf(c.below)}. Logo acima (100% a 105%): ${nf(c.above)}. Dos ${nf(c.below + c.above)} contratos dessa faixa, ${pct(c.below, c.below + c.above)} ficam abaixo. ${WALL_LAW}`,
        text: `contratos por ajuste direto em ${y} logo abaixo de ${eurN(l)}; ${nf(c.above)} logo acima.`,
        viz: {
          kind: 'cols', axis: [`${nf(b.levels[0])} €`, `${nf(b.levels.at(-1)!)} €`],
          cols: b.levels.flatMap(lvl => {
            const x = cell(lvl), hi = lvl === l;
            return [
              // The wall itself is a count worth a second look: brick (docs/design.md §4.2), the rest size green.
              { h: 100 * (x?.below ?? 0) / max, color: hi ? 'var(--warn)' : undefined, title: `${nf(x?.below ?? 0)} logo abaixo de ${eurN(lvl)}` },
              { h: 100 * (x?.above ?? 0) / max, tone: 'dim' as const, title: `${nf(x?.above ?? 0)} logo acima de ${eurN(lvl)}` }
            ];
          })
        }
      };
    }
    case 'B2': {
      // The count share is the head's «sem concurso» (categorias, every procedure); this row says the money, so the two never compete.
      const y = yearOf(it.B2.years), rows = it.B2.values.filter(v => v.year === y);
      if (!rows.length) return null;
      const de = rows.reduce((t, v) => t + v.directEuros, 0), e = rows.reduce((t, v) => t + v.euros, 0);
      const d = rows.reduce((t, v) => t + v.direct, 0), n = rows.reduce((t, v) => t + v.n, 0);
      return {
        big: pct(de, e),
        // Summed over bens, serviços and obras (a contract with two parts counts in both), so not the head's money share: said so.
        short: `do dinheiro sem concurso, somando bens, serviços e obras, ${y}`,
        info: `Em ${y}, ${eurM(de)} de ${eurM(e)} em contratos de bens, serviços e obras foram sem concurso (sem contar acordos-quadro). Em número são ${nf(d)} de ${nf(n)} contratos (${pct(d, n)}): muitos contratos pequenos, pouco dinheiro. As barras: a mesma parte do dinheiro em bens, serviços e obras.`,
        text: `do dinheiro em contratos de ${y} foi sem concurso, em ${pct(d, n)} dos contratos.`,
        viz: { kind: 'rows', rows: rows.map(v => ({ label: TYPE_SHORT[v.category] ?? v.label, pct: share(v.directEuros, v.euros), text: pct(v.directEuros, v.euros), color: 'var(--warn)' })) }
      };
    }
    case 'B3': {
      const b = it.B3, y = yearOf(b.years), x = b.values.find(v => v.year === y);
      if (!x) return null;
      return {
        big: pct(x.small, x.contracts),
        short: `abaixo de ${eurN(b.small)}, ${y}`,
        info: `${nf(x.small)} de ${nf(x.contracts)} contratos de ${y} ficaram abaixo de ${eurN(b.small)}, e somam ${pct(x.smallEuros, x.euros)} do valor. Os de ${eurN(b.giant)} ou mais somam ${pct(x.giantEuros, x.euros)} do valor.`,
        text: `dos contratos de ${y} ficaram abaixo de ${eurN(b.small)} e somam ${pct(x.smallEuros, x.euros)} do valor.`,
        viz: { kind: 'rows', rows: [
          { label: `< ${eurN(b.small)}`, pct: share(x.small, x.contracts), text: pct(x.small, x.contracts) },
          { label: `≥ ${eurN(b.giant)}`, pct: share(x.giantEuros, x.euros), text: `${pct(x.giantEuros, x.euros)} do valor` }
        ] }
      };
    }
    case 'B4': {
      const rows = it.B4.rows, divisions = new Set(rows.map(r => r.division)).size, when = span(it.B4.years);
      const perMonth = MONTHS.map((_, m) => rows.filter(r => r.month === m + 1).length), max = Math.max(1, ...perMonth);
      return {
        big: nf(divisions),
        short: `${divisions === 1 ? 'categoria' : 'categorias'} com mês de pico, ${when}`,
        info: `Categorias que, em pelo menos 3 de cada 4 anos de ${when}, assinam num mês muito mais contratos do que num mês médio. As colunas: quantas têm o pico em cada mês.`,
        text: `${divisions === 1 ? 'categoria assina' : 'categorias assinam'} em pelo menos 3 de cada 4 anos muito mais num mês do que num mês médio.`,
        viz: { kind: 'cols', axis: ['jan', 'dez'], cols: perMonth.map((n, m) => ({ h: 100 * n / max, tone: n ? 'hi' as const : 'dim' as const, title: `${MONTHS[m]}: ${n}` })) }
      };
    }
    case 'B6': {
      const t = it.B6.total, when = span(it.B6.years);
      return {
        big: pct(t.withSuccessor, t.leads),
        short: `com novo contrato, ${when}`,
        info: `${nf(t.withSuccessor)} de ${nf(t.leads)} contratos de serviços terminados (${when}, até ${ptDate(it.B6.asOf)}) tiveram depois outro contrato do mesmo comprador e código; ${nf(t.sameSupplier)} desses ${nf(t.withSuccessor)} (${pct(t.sameSupplier, t.withSuccessor)}) com o mesmo fornecedor.`,
        text: 'dos contratos de serviços terminados tiveram depois outro contrato do mesmo comprador e código.',
        viz: { kind: 'rows', rows: [
          { label: 'Com novo contrato', pct: share(t.withSuccessor, t.leads), text: pct(t.withSuccessor, t.leads) },
          { label: 'Mesmo fornecedor', pct: share(t.sameSupplier, t.withSuccessor), text: pct(t.sameSupplier, t.withSuccessor) }
        ] }
      };
    }
    case 'B7': {
      const b = it.B7, y = yearOf(b.years), all = (yr: number) => b.values.find(v => v.year === yr && isAll(v.division));
      const a = all(y);
      if (!a) return null;
      const ys = file.years.display.filter(yr => all(yr));
      return {
        big: pct(a.single, a.procedures),
        short: `com um só concorrente, ${y}`,
        info: `${nf(a.single)} de ${nf(a.procedures)} procedimentos com concorrência de ${y} (concursos, consultas e outros; os contratos sem concurso não entram) tiveram um só concorrente indicado no Portal BASE. As barras: o mesmo em cada ano.`,
        text: `dos procedimentos de ${y} tiveram um só concorrente indicado.`,
        viz: { kind: 'rows', rows: ys.map(yr => { const x = all(yr)!; return { label: String(yr), pct: share(x.single, x.procedures), text: pct(x.single, x.procedures), color: 'var(--warn)' }; }) }
      };
    }
    case 'B8': {
      const a = it.B8.values.find(v => isAll(v.division)), when = span(it.B8.years);
      if (!a || a.publish.median === null || a.publish.p90 === null) return null;
      const max = Math.max(1, a.publish.p90, a.decide.p90 ?? 0);
      return {
        big: days(a.publish.median),
        short: `até publicar (mediana), ${when}`,
        info: `Dos ${nf(a.publish.n)} contratos de ${when}, metade foi publicada no Portal BASE até ${days(a.publish.median)} depois de assinada; 9 em cada 10 até ${days(a.publish.p90)}.`,
        text: 'é a mediana entre a assinatura de um contrato e a sua publicação no Portal BASE.',
        viz: { kind: 'rows', rows: [
          { label: 'Mediana', pct: 100 * a.publish.median / max, text: days(a.publish.median) },
          { label: 'Percentil 90', pct: 100 * a.publish.p90 / max, text: days(a.publish.p90) }
        ] }
      };
    }
    case 'B9': {
      const a = it.B9.values.find(v => isAll(v.division)), when = span(it.B9.years);
      if (!a) return null;
      return {
        big: pct(a.framework, a.n),
        short: `por acordo-quadro, ${when}`,
        info: `${nf(a.framework)} de ${nf(a.n)} contratos de ${when} foram ao abrigo de um acordo-quadro (condições negociadas antes, para várias compras). Compra centralizada: ${pct(a.centralised, a.n)}; com critérios ecológicos: ${pct(a.eco, a.n)}, da mesma base.`,
        text: `dos contratos de ${when} foram ao abrigo de um acordo-quadro.`,
        viz: { kind: 'rows', rows: [
          { label: 'Acordo-quadro', pct: share(a.framework, a.n), text: pct(a.framework, a.n) },
          { label: 'Centralizado', pct: share(a.centralised, a.n), text: pct(a.centralised, a.n) },
          { label: 'Ecológicos', pct: share(a.eco, a.n), text: pct(a.eco, a.n) }
        ] }
      };
    }
    case 'B10': {
      const y = yearOf(it.B10.years), x = it.B10.values.find(v => v.year === y);
      if (!x) return null;
      const max = Math.max(1, x.withMod), up = Number(x.exceeds);
      return {
        big: nf(x.withMod),
        short: `contratos modificados, ${y}`,
        info: `${nf(x.withMod)} contratos de ${y} têm pelo menos uma modificação publicada. Em ${nf(up)} deles (${pct(up, x.withMod)} dos ${nf(x.withMod)}) o preço final ficou acima do inicial; em ${nf(x.above50)} (${pct(x.above50, x.withMod)}), mais de 50% acima.`,
        text: `contratos de ${y} com pelo menos uma modificação publicada; em ${nf(up)} o preço final ficou acima do inicial.`,
        viz: { kind: 'rows', rows: [
          { label: 'Modificados', pct: 100, text: nf(x.withMod) },
          { label: 'Preço acima', pct: 100 * up / max, text: nf(up) },
          { label: 'Mais de +50%', pct: 100 * x.above50 / max, text: nf(x.above50) }
        ] }
      };
    }
    case 'B11': {
      const b = it.B11, y = b?.years.includes(2025) ? 2025 : b?.values.filter(v => !v.partYear).at(-1)?.year;
      const x = b?.values.find(v => v.year === y);
      if (!b || !x || x.partYear) return null;
      return {
        big: pct(x.afterYear.n, x.contracts),
        short: `publicados depois do fim do ano, ${y}`,
        info: `${nf(x.afterYear.n)} de ${nf(x.contracts)} contratos de ${y} só foram publicados depois de 31 de dezembro desse ano. Depois do fim previsto: ${nf(x.afterEnd.n)} de ${nf(x.afterEnd.of)} (${pct(x.afterEnd.n, x.afterEnd.of)}). Mediana entre a assinatura e a publicação: ${x.lag.median ?? '—'} dias.`,
        text: `dos contratos de ${y} só foram publicados depois de 31 de dezembro desse ano; mediana de ${x.lag.median ?? '—'} dias entre a assinatura e a publicação.`,
        viz: { kind: 'rows', rows: [
          { label: 'Depois do fim do ano', pct: share(x.afterYear.n, x.contracts), text: pct(x.afterYear.n, x.contracts) },
          { label: 'Depois do fim previsto', pct: share(x.afterEnd.n, x.afterEnd.of), text: pct(x.afterEnd.n, x.afterEnd.of) },
          { label: `Mais de ${b.lagDays} dias`, pct: share(x.lag.over, x.lag.n), text: pct(x.lag.over, x.lag.n) }
        ] }
      };
    }
    case 'B12': {
      const b = it.B12, y = b ? yearOf(b.years) : 2025, a = b?.values.find(v => v.year === y)?.cells.find(c => c.key === '*');
      if (!b || !a || a.median === null) return null;
      return {
        big: days(a.median),
        short: `até à 1.ª modificação, ${y}`,
        info: `Mediana dos ${nf(a.timed)} contratos de ${y} com data da primeira modificação: ${days(a.median)}; ${nf(a.within)} de ${nf(a.timed)} (${pct(a.within, a.timed)}) até ${b.within} dias. Prazo de execução maior que o inicial: ${nf(a.termLonger)} de ${nf(a.termWith)} (${pct(a.termLonger, a.termWith)}).`,
        text: `é a mediana até à primeira modificação publicada dos contratos de ${y}; ${pct(a.termLonger, a.termWith)} dos contratos modificados ficaram com um prazo de execução superior ao inicial.`,
        viz: { kind: 'rows', rows: [
          { label: `Até ${b.within} dias`, pct: share(a.within, a.timed), text: pct(a.within, a.timed) },
          { label: 'Prazo superior', pct: share(a.termLonger, a.termWith), text: pct(a.termLonger, a.termWith) },
          { label: 'Prazo mais do dobro', pct: share(a.termDouble, a.termWith), text: pct(a.termDouble, a.termWith) }
        ] }
      };
    }
    case 'B13': {
      const b = it.B13, y = b ? yearOf(b.years) : 2025;
      if (!b) return null;
      const cell = (k: string) => b.values.find(v => v.year === y && v.division === '*' && v.bucket === k);
      const one = cell('1'), many = cell('5+');
      if (!one || !many || one.median === null || many.median === null) return null;
      const pc = (f: number) => `${dec(100 * f)}%`;
      const max = Math.max(0.0001, ...b.buckets.map(k => cell(k.key)?.median ?? 0));
      return {
        big: pc(many.median),
        short: `de desconto com 5+ concorrentes, ${y}`,
        info: `Desconto mediano sobre o preço base nos ${nf(many.n)} procedimentos de ${y} com 5 ou mais concorrentes indicados. Nos ${nf(one.n)} com um só concorrente: ${pc(one.median)}; ${nf(one.atBase)} deles (${pct(one.atBase, one.n)}) assinaram pelo próprio preço base${2 * one.atBase > one.n ? ': mais de metade, por isso a mediana é zero' : ''}.`,
        text: `é o desconto mediano sobre o preço base em ${y} nos procedimentos com 5 ou mais concorrentes indicados; com 1 concorrente, ${pc(one.median)}.`,
        viz: { kind: 'rows', rows: b.buckets.map(k => { const c = cell(k.key); return { label: k.label, pct: 100 * (c?.median ?? 0) / max, text: c?.median == null ? '—' : pc(c.median) }; }) }
      };
    }
    case 'B14': {
      const b = it.B14, a = b?.cells.find(c => c.key === '*'), n = a?.byYear.find(v => v.year === (b?.asOfYear ?? 0) + 1);
      if (!b || !a || !n) return null;
      const max = Math.max(1, ...a.byYear.map(v => v.euros)), next = b.asOfYear + 1;
      return {
        big: eurM(n.euros),
        short: `com fim previsto em ${next}`,
        info: `Preço total dos ${nf(n.n)} contratos já assinados (até ${b.asOfYear}) com fim previsto em ${next}. Não é o que será gasto nesse ano: é o preço do contrato inteiro.`,
        text: `é o preço total dos contratos já assinados com fim previsto em ${next}; não é o que será gasto nesse ano.`,
        viz: { kind: 'cols', axis: [String(a.byYear[0].year), String(a.byYear.at(-1)!.year)], cols: a.byYear.map(v => ({ h: 100 * v.euros / max, tone: v.year === next ? 'hi' as const : 'dim' as const, title: `${v.year}: ${eurM(v.euros)}` })) }
      };
    }
    case 'B16': {
      const b = it.B16, y = b ? yearOf(b.years) : 2025, a = b?.values.find(v => v.year === y && isAll(v.division));
      if (!b || !a) return null;
      const n = a.price.n + a.multi.n, e = a.price.euros + a.multi.euros;
      if (!n) return null;
      return {
        big: pct(a.multi.euros, e),
        short: `do valor escolhido por vários fatores, ${y}`,
        info: `Nos contratos adjudicados em concurso em ${y} (sem ajuste direto, acordo-quadro, contratação excluída nem isenção dos setores especiais) que indicam o critério, ${eurM(a.multi.euros)} de ${eurM(e)} foram adjudicados por vários fatores (multifator), em ${nf(a.multi.n)} de ${nf(n)} contratos (${pct(a.multi.n, n)}). Os outros, só pelo preço ou custo (monofator).`,
        text: `do valor dos contratos adjudicados em concurso em ${y} foi adjudicado por vários fatores, em ${pct(a.multi.n, n)} dos contratos; o resto só pelo preço.`,
        viz: { kind: 'rows', rows: [
          { label: 'Valor', pct: share(a.multi.euros, e), text: pct(a.multi.euros, e) },
          { label: 'Contratos', pct: share(a.multi.n, n), text: pct(a.multi.n, n) }
        ] }
      };
    }
    case 'B15': {
      const b = it.B15, e = b?.elections.at(-1), w = e?.windows;
      if (!b || !e || !w || w.length < 2) return null;
      const max = Math.max(1, ...w.map(x => x.contracts));
      const others = w.slice(1).map(x => `${nf(x.contracts)} nos mesmos dias de ${e.year - x.back}`).join(' e ');
      // The baseline (QA audit 30 Oct 2026): the rise into the election year beside the rise of the year before, which had none,
      // so a normal yearly rise is not read as a pre-election one.
      const g = electionGrowth(w);
      const base = g ? ` Face a ${e.year - 1}: ${g.now}; de ${e.year - 2} para ${e.year - 1}, sem eleições autárquicas: ${g.before}.` : '';
      return {
        big: nf(w[0].contracts),
        short: g ? `contratos antes das eleições, ${e.year} (${g.now}; um ano antes, sem eleições: ${g.before})` : `contratos antes das eleições, ${e.year}`,
        info: `Contratos dos ${nf(b.municipalities)} municípios nos ${b.windowDays} dias antes das eleições autárquicas de ${e.year}; ${others}.${base} Só observações: não diz porquê.`,
        text: `contratos dos municípios nos ${b.windowDays} dias antes das eleições autárquicas de ${e.year}; ${others}.${base}`,
        viz: { kind: 'rows', rows: w.map(x => ({ label: String(e.year - x.back), pct: 100 * x.contracts / max, text: nf(x.contracts) })) }
      };
    }
  }
}


/**
 * The subject a figure is about, in plain words: Concorrência groups the folded figures under one of these (in this order), and
 * its chips filter by them. Each subject's one line sits behind its (i). Every figure is in exactly one subject.
 */
export interface Topic { key: string; label: string; about: string; ids: FigureId[] }
export const TOPICS: Topic[] = [
  { key: 'direto', label: 'Sem concurso', ids: ['B2', 'B1'],
    about: 'Que parte se compra sem concurso, e quantos contratos ficam logo abaixo de 20 000 €.' },
  { key: 'concorrentes', label: 'Concorrentes', ids: ['B7', 'B13', 'B16'],
    about: 'Quantas empresas concorrem, o desconto sobre o preço base com cada número de concorrentes, e se o vencedor é escolhido só pelo preço.' },
  { key: 'modificacoes', label: 'Depois de assinar', ids: ['B10', 'B12'],
    about: 'Contratos que mudam de preço ou de prazo depois de assinados, e quando.' },
  { key: 'renovacao', label: 'Quando acabam', ids: ['B6', 'B9'],
    about: 'O que vem depois de um contrato acabar, e quanto se compra por acordos-quadro.' },
  { key: 'valor-prazo', label: 'Valores e prazos', ids: ['B3', 'B14', 'B8', 'B11'],
    about: 'O tamanho dos contratos, o que já está assinado para os próximos anos, e quanto demoram a ser publicados.' },
  { key: 'calendario', label: 'Calendário', ids: ['B4', 'B15'],
    about: 'Em que meses cada categoria compra mais, e quanto contratam os municípios antes das eleições.' }
];
