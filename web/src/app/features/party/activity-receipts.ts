import { ActivityFile, Ally, PartyActivity } from '../../core/models/activity.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';

export const NO_THEME_LABEL = 'Nenhuma comissão marcada como competente';

export function proposalItems(f: ActivityFile, code: string, a: PartyActivity): ReceiptItem[] {
  const total = a.proposals.reduce((n, p) => n + p.count, 0);
  return [
    { label: `Iniciativas de ${code}`, value: `${a.proposals.map(p => p.count).join(' + ')} = ${total}`, src: f.src.proposals },
    ...a.proposals.map(p => ({ label: p.type, value: String(p.count), src: f.src.proposals }))
  ];
}

export function lawItems(f: ActivityFile, code: string, a: PartyActivity): ReceiptItem[] {
  const l = a.laws;
  return [
    { label: `Projetos de lei de ${code}`, value: String(l.total), src: f.src.proposals },
    {
      label: 'Votação na generalidade', src: f.src.laws,
      value: `${l.genVoted} votados = ${l.genApproved} aprovados + ${l.genRejected} rejeitados\n` +
        `${l.total} − ${l.genVoted} = ${l.genNotVoted} sem esta votação` +
        (l.genPercentage === null ? '' : `\n${l.genApproved} ÷ ${l.genVoted} = ${l.genPercentage}% aprovados dos votados`)
    },
    {
      label: 'Votação final global', src: f.src.laws,
      value: `${l.finalVoted} votados = ${l.finalApproved} aprovados + ${l.finalRejected} rejeitados` +
        (l.publishedNoFinal ? `\n${l.publishedNoFinal} ${l.publishedNoFinal === 1 ? 'publicado' : 'publicados'} como lei sem votação final global no ficheiro` : '')
    }
  ];
}

export function themeItems(f: ActivityFile, code: string, a: PartyActivity): ReceiptItem[] {
  return a.themes.map(t => ({ label: t.name ?? NO_THEME_LABEL, value: `${t.count} ${t.count === 1 ? 'iniciativa' : 'iniciativas'} de ${code}`, src: f.src.themes }));
}

export function allyItems(f: ActivityFile, code: string, al: Ally): ReceiptItem[] {
  const line = (c: Ally['all']) => c.percentage === null
    ? 'Nenhuma votação conta.'
    : `${c.same} ÷ ${c.compared} = ${c.percentage}%`;
  return [
    { label: `${code} e ${al.party} no mesmo sentido`, value: line(al.all), src: f.src.allies },
    { label: 'Em iniciativas do Governo', value: line(al.gov), src: f.src.allies },
    { label: 'Nas restantes iniciativas', value: line(al.other), src: f.src.allies }
  ];
}

export function contestedItems(f: ActivityFile): ReceiptItem[] {
  return [
    { label: 'Votações na generalidade não marcadas como unânimes', value: String(f.contested), src: f.src.allies },
    { label: 'Das quais em iniciativas do Governo', value: String(f.governmentVotes), src: f.src.allies }
  ];
}

/** Everything in the "O que propõe" answer line. */
export function summaryItems(f: ActivityFile, code: string, a: PartyActivity): ReceiptItem[] {
  const named = a.themes.filter(t => t.id);
  const items = [...proposalItems(f, code, a).slice(0, 1), ...lawItems(f, code, a).slice(0, 2)];
  if (named.length) {
    const top = named.filter(t => t.count === named[0].count);
    items.push(top.length === 1
      ? { label: 'Tema com mais iniciativas', value: `${named[0].name}: ${named[0].count} (seguinte: ${named[1]?.count ?? 0})`, src: f.src.themes }
      : { label: 'Tema com mais iniciativas', value: `Empate, ${named[0].count} cada: ${top.map(t => t.name).join('; ')}. Por isso a frase não indica um tema.`, src: f.src.themes });
  }
  return items;
}

/** The highest and lowest agreement, and every group's value so the ranking can be checked. */
export function closestItems(f: ActivityFile, code: string, a: PartyActivity): ReceiptItem[] {
  return [
    ...contestedItems(f).slice(0, 1),
    ...a.allies.map(al => ({
      label: `${code} e ${al.party}`,
      value: al.all.percentage === null ? 'Nenhuma votação conta.' : `${al.all.same} ÷ ${al.all.compared} = ${al.all.percentage}%`,
      src: f.src.allies
    }))
  ];
}

/** The party's positions across contested votes, all and on Government initiatives. */
export function profileItems(f: ActivityFile, code: string, a: PartyActivity): ReceiptItem[] {
  const line = (c: PartyActivity['profile']['all']) =>
    `A favor ${c.F} (${c.pct.F}%) + contra ${c.C} (${c.pct.C}%) + abstenção ${c.A} (${c.pct.A}%) + sem posição única ${c.other} (${c.pct.other}%) = ${c.total}`;
  return [
    { label: `${code} em todas as votações`, value: line(a.profile.all), src: f.src.profile },
    { label: `${code} em iniciativas do Governo`, value: line(a.profile.gov), src: f.src.profile }
  ];
}
