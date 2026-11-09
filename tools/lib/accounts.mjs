/**
 * accounts.mjs — relator.pt
 *
 * The State's yearly account (Conta Geral do Estado) as Parliament votes it: the rules, pure functions over the Atividades file
 * (DAatividades, AtividadesGerais.Relatorios[]). tools/budget.mjs downloads the file and puts each year's account next to that
 * year's budget. Nothing is typed by hand: a report counts when its Tipo is "CGE", its year is read from its official title
 * (Assunto "Conta Geral do Estado de 2025"), and each vote is read from its official line with the same rule as every other vote
 * of the site (lib/vote-line.mjs). A new year's account appears by itself on the next run.
 */
import { parseLine, plainLine } from './vote-line.mjs';

/** The report type Parliament gives the State's account (Relatorios[].Tipo; DescTipo "Conta Geral do Estado"). */
export const ACCOUNT_TYPE = 'CGE';
const TITLE = /^Conta Geral do Estado de (\d{4})$/i;

export const ACCOUNT_RULE =
  'Relatórios do tipo CGE (campo Tipo; DescTipo «Conta Geral do Estado»); o ano é o do título oficial (Assunto «Conta Geral do Estado de <ano>»). ' +
  'Votação em plenário = VotacaoDebate[] (data, resultado, detalhe, ausencias, descricao), cada uma como o Parlamento a publica; a posição de cada partido é a coluna da ' +
  'linha oficial (detalhe) onde a sigla aparece sem número, a mesma regra das outras votações do site, pela ordem dos lugares. Relatório da comissão = VotacaoRelatorio ' +
  '(data, resultado, descricao). Relatores = Relatores[] (nome e grupo parlamentar). Documentos = Documentos[] (título, data e endereço oficiais). Sem alterações.';

const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
const text = v => String(v ?? '').replace(/\s+/g, ' ').trim() || null;
/** "2026-10-21" or "2026-10-21 00:00:00.0" → "2026-10-21"; anything else → null. */
const day = v => String(v ?? '').match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? null;

/**
 * One plenary vote: the official line read into one position per party (`codes` = every code parties.json knows), in seat order
 * (`seatOrder`, largest group first; a party not in it after them). A line with a token the rule cannot read stops the run.
 * A unanimous vote with no line keeps its result and `unanimous`, no positions.
 */
export function plenaryVote(v, codes, seatOrder = []) {
  const detalhe = String(v?.detalhe ?? '').trim();
  let positions = [], dissent = [], line = null;
  if (detalhe) {
    const parsed = parseLine(detalhe, codes);
    if (parsed.unknown.length) throw new Error(`Conta Geral do Estado: votação ${v?.id}: linha com partes que a regra não lê: ${parsed.unknown.join(', ')}`);
    const at = c => { const i = seatOrder.indexOf(c); return i < 0 ? seatOrder.length + codes.indexOf(c) : i; };
    positions = Object.entries(parsed.positions).filter(([, p]) => p !== null).sort((a, b) => at(a[0]) - at(b[0])).map(([code, vote]) => ({ code, vote }));
    dissent = parsed.dissent;
    line = plainLine(detalhe);
  }
  const absent = arr(v?.ausencias).map(text).filter(Boolean);
  return {
    id: text(v?.id), date: day(v?.data), result: text(v?.resultado), line, positions,
    ...(dissent.length ? { dissent } : {}),
    ...(absent.length ? { absent } : {}),
    ...(text(v?.descricao) ? { note: text(v?.descricao) } : {}),
    unanimous: String(v?.unanime ?? '').trim().toLowerCase() === 'unanime'
  };
}

/**
 * Every State account in the file's Relatorios[]: { year, title, entered, committee, rapporteurs, plenary: [votes], report, docs },
 * newest year first. A CGE report whose title has no year stops the run (the title is the only place the year is written).
 */
export function accountsOf(relatorios, codes, seatOrder = []) {
  const out = [];
  for (const r of arr(relatorios)) {
    if (String(r?.Tipo ?? '').trim() !== ACCOUNT_TYPE) continue;
    const title = text(r.Assunto);
    const m = title?.match(TITLE);
    if (!m) throw new Error(`Conta Geral do Estado: relatório de tipo CGE com um título sem ano: "${title}".`);
    const rep = r.VotacaoRelatorio;
    out.push({
      year: Number(m[1]), title, entered: day(r.DataEntrada), committee: text(r.Comissao),
      rapporteurs: arr(r.Relatores).map(x => ({ name: text(x?.nome), party: text(x?.gp) })).filter(x => x.name),
      plenary: arr(r.VotacaoDebate).map(v => plenaryVote(v, codes, seatOrder)).sort((a, b) => String(a.date).localeCompare(String(b.date))),
      report: rep ? { date: day(rep.data), result: text(rep.resultado), ...(text(rep.descricao) ? { note: text(rep.descricao) } : {}) } : null,
      docs: arr(r.Documentos).map(d => ({ title: text(d?.TituloDocumento), type: text(d?.TipoDocumento), date: day(d?.DataDocumento), url: text(d?.URL) })).filter(d => d.url)
    });
  }
  const years = out.map(a => a.year);
  const twice = years.find((y, i) => years.indexOf(y) !== i);
  if (twice) throw new Error(`Conta Geral do Estado: duas contas de ${twice} no ficheiro.`);
  return out.sort((a, b) => b.year - a.year);
}
