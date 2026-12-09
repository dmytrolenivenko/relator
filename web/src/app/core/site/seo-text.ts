/**
 * The words search engines and AI crawlers read for each kind of page: its name and its description.
 * One place for both readers: the page components give them to the tab title and meta tags (core/site/page-title.ts), and the
 * build's prerender (tools/prerender.mjs, tools/lib/prerender.mjs) writes the same words into the page's HTML, so what a crawler
 * that does not run JavaScript reads is what a browser shows. No imports and plain TypeScript only (as flags/flag-text.ts):
 * Node imports this file as is. Facts only, in the source's own words: nothing here says more than the data does.
 */

/** 2026-10-21 → 21-10-2026, as the site writes dates; «—» when there is none. */
export const dmy = (iso: string | null | undefined): string => iso ? iso.split('-').reverse().join('-') : '—';

/** Every author the file gives, in full (the initiative's authors as the Iniciativas file lists them). */
export function authorText(a: { groups: string[]; other: string | null; committee: string | null; deputies: string[] }): string {
  if (a.groups.length) return a.groups.join(', ');
  return [a.other, a.committee, a.deputies.join(', ')].filter(Boolean).join(' · ') || 'A fonte não indica';
}

export const partyDescription = (name: string, code: string, inParliament: boolean): string => inParliament
  ? `${name} (${code}) na Assembleia da República: como vota, o que propõe e os seus deputados, com a fonte de cada número.`
  : `${name} (${code}): registo no Tribunal Constitucional, com a fonte de cada dado.`;

export const deputyDescription = (name: string, legislature: string): string =>
  `${name}: registo biográfico e atividade parlamentar na legislatura ${legislature}, a partir dos ficheiros oficiais da Assembleia da República.`;

export const voteName = (type: string, number: string): string => `${type} ${number}`;

export const voteDescription = (result: string | null, generalidade: string | null, title: string): string =>
  `${result ?? 'Votação'} na generalidade a ${dmy(generalidade)}: ${title}`;

export const initiativeName = (type: string, number: string): string => `${type} ${number}`;

/** A text cut at a word, with an ellipsis. */
const cut = (t: string, max: number): string => { const x = t.replace(/\s+/g, ' ').trim(); return x.length <= max ? x : x.slice(0, max).replace(/[\s,;:.–—-]+\S*$/, '') + '…'; };

/** A hearing or an audience (`/audicao/:id`, `/audiencia/:id`): the first name heard is the page's name. */
export const hearingName = (kind: 'audicao' | 'audiencia', who: string[]): string => `${kind === 'audiencia' ? 'Audiência' : 'Audição'}: ${cut(who[0] ?? '', 60)}`;
export const hearingDescription = (kind: 'audicao' | 'audiencia', who: string[], date: string | null, subject: string): string =>
  `${kind === 'audiencia' ? 'Audiência' : 'Audição'} de ${cut(who.join(', '), 90)}${date ? ' em ' + dmy(date) : ''}: ${cut(subject, 160)}`;

/** An organisation of the EU Transparency Register (`/organizacao/:id`). */
export const orgName = (name: string): string => cut(name, 70);
export const orgDescription = (name: string): string =>
  `${name} no Registo de Transparência da UE: interesses, pessoas envolvidas, custos e clientes declarados.`;

export const initiativeDescription = (type: string, number: string, entrada: string | null, authors: string, title: string): string =>
  `${type} ${number}, entrada a ${dmy(entrada)}, proposto por ${authors}: ${title}`;

export const entityDescription = (name: string, nif: string, fundsOnly: boolean): string => fundsOnly
  ? `Fundos europeus recebidos por ${name} (NIF ${nif}): PRR e Portugal 2030, projetos e valores pagos, com a fonte de cada número.`
  : `Contratos públicos de ${name} (NIF ${nif}) no Portal BASE em 2025 e 2026: valores, entidades com quem contratou e maiores contratos, com a fonte de cada número.`;

/**
 * The pages that are not one record: address, the name in the tab (the route's `title`, minus «Relator.pt · »), a one-line description
 * and the sections it leads to. tools/test/prerender.test.mjs checks every name against app.routes.ts.
 */
export interface StaticPage { path: string; name: string; description: string; }

export const STATIC_PAGES: StaticPage[] = [
  { path: '/', name: 'Início', description: 'O que decide o Parlamento, para onde vai o dinheiro público e quem é ouvido nas leis, a partir dos ficheiros oficiais. Cada valor mostra o ficheiro de onde veio.' },
  { path: '/acompanhar', name: 'Acompanhar', description: 'Tudo o que se pode acompanhar: o que o Parlamento decide, para onde vai o dinheiro público, quem é ouvido nas leis, os temas e o que segue.' },
  { path: '/parlamento', name: 'Parlamento', description: 'Partidos, deputados, votações e iniciativas da Assembleia da República, com a fonte oficial de cada número.' },
  { path: '/partidos', name: 'Partidos', description: 'Os partidos com lugar na Assembleia da República e os registados no Tribunal Constitucional: lugares, líder e como votam.' },
  { path: '/deputados', name: 'Deputados', description: 'Os deputados da Assembleia da República: partido, círculo eleitoral e atividade, a partir dos ficheiros oficiais.' },
  { path: '/votacoes', name: 'Votações', description: 'Todas as votações na generalidade da legislatura atual, com a posição de cada partido e a ligação ao registo oficial.' },
  { path: '/iniciativas', name: 'Iniciativas', description: 'Os projetos e propostas apresentados na Assembleia da República, com autores, etapa do percurso e votações.' },
  { path: '/governo', name: 'Governo', description: 'Quem tem cada ministério do Governo, desde quando, e se responde às perguntas dos deputados, a partir do Portal do Governo e dos ficheiros do Parlamento.' },
  { path: '/vota-tu', name: 'Vota tu', description: 'Seis jogos com votações reais do Parlamento para ver com que partidos concordas. Não é uma recomendação de voto.' },
  { path: '/vota-tu/palavras-e-votos', name: 'Dizem e fazem?', description: 'O que os partidos dizem nos programas de 2025, o que propõem no Parlamento e como votam, num tema da tua vida, sem saberes de quem é até as cartas virarem. Não é uma recomendação de voto.' },
  { path: '/o-que-defendem', name: 'O que defendem os partidos', description: 'Compara os programas eleitorais de 2025 de dois ou mais partidos, tema a tema, com as frases palavra por palavra e a página. Não é uma recomendação de voto.' },
  { path: '/financas', name: 'Finanças', description: 'Para onde vai o dinheiro público: o Orçamento do Estado, os contratos públicos, a concorrência e as oportunidades.' },
  { path: '/orcamento', name: 'Orçamento do Estado', description: 'O Orçamento do Estado: quanto e para onde vai o dinheiro, quem o aprovou e como é gasto mês a mês.' },
  { path: '/contratos', name: 'Contratos públicos', description: 'Os contratos públicos do Portal BASE: quem compra, o que compra, a quem e quanto sem concurso.' },
  { path: '/concorrencia', name: 'Concorrência', description: 'Quando o Estado compra com concorrência e quando não: ajustes diretos, concursos com uma só proposta e preços.' },
  { path: '/mercado', name: 'O meu mercado', description: 'Que contratos públicos terminam nos próximos meses, na tua categoria e no teu distrito, e quem os tem hoje.' },
  { path: '/influencia', name: 'Influência', description: 'Quem é ouvido e consultado nas leis: audições, audiências, pareceres, consultas públicas e o registo de transparência da UE.' },
  { path: '/leis', name: 'Leis em vigor', description: 'As leis aprovadas e publicadas nesta legislatura, com quem foi ouvido antes da votação.' },
  { path: '/em-discussao', name: 'Em discussão', description: 'As leis em discussão no Parlamento, com quem está a ser ouvido e as consultas públicas abertas.' },
  { path: '/audicoes', name: 'Audições', description: 'Quem as comissões parlamentares chamaram para ouvir, com a data, a comissão e o assunto.' },
  { path: '/audiencias', name: 'Audiências', description: 'Quem pediu para ser recebido pelas comissões parlamentares, com a data, a comissão e o assunto.' },
  { path: '/registo-ue', name: 'Registo de transparência da UE', description: 'As organizações com sede em Portugal inscritas no Registo de Transparência da União Europeia, com custos e pessoas declarados.' },
  { path: '/lei-do-lobby', name: 'Lei do lobby', description: 'O calendário da lei que cria o registo de transparência e as listas de reuniões, e o que o Relator.pt mostra entretanto.' },
  { path: '/sobre', name: 'Sobre', description: 'Quem faz o Relator.pt, como trata os dados, o que não faz e como confirmar cada número.' },
  { path: '/privacidade', name: 'Privacidade', description: 'O que o Relator.pt conta, para quê, por quanto tempo, e como pedir acesso ou apagamento.' }
];
