/**
 * worker/digest.mjs — relator.pt
 *
 * The alert's lines (docs/ToDo/plano-seguir-email.md §1.6, §4; phase F5), pure: no database, no network. From the events of the days
 * since the last email (data/events/<day>.json, tools/events.mjs) and the contracts of followed companies and bodies, one line per
 * thing followed, the strongest first; facts only, in the pipeline's own words (tools/lib/events.mjs: `t`, partyText). The site's
 * /seguir builds its lines from the same files (web/src/app/core/reader/follow-rules.ts linesFor); a test keeps the committee themes equal.
 *
 * A burst becomes a count: thirty votes of a party over the period are one line («PS em 30 votações: 22 a favor, 6 contra, 2 abstenções»).
 */
import { partyText } from '../tools/lib/events.mjs';

/** Lines in the email; the rest is «e mais N na tua página». */
export const EMAIL_LINES = 5;

/** The six themes (web/src/app/core/site/themes.ts THEMES; a test keeps them equal). */
export const THEME_LABEL = {
  social: 'Saúde e social', educacao: 'Educação e cultura', economia: 'Economia e infraestruturas',
  seguranca: 'Segurança e justiça', ambiente: 'Ambiente', estado: 'Estado e finanças'
};
/** Each committee's theme by its official name (themes.ts COMMITTEE_NAMES + COMMITTEE_THEME; a test keeps them equal). */
const COMMITTEES = {
  'Comissão de Saúde': 'social', 'Comissão de Trabalho, Segurança Social e Inclusão': 'social',
  'Comissão de Educação e Ciência': 'educacao', 'Comissão de Cultura, Comunicação, Juventude e Desporto': 'educacao',
  'Comissão de Economia e Coesão Territorial': 'economia', 'Comissão de Infraestruturas, Mobilidade e Habitação': 'economia',
  'Comissão de Agricultura e Pescas': 'economia',
  'Comissão de Defesa Nacional': 'seguranca', 'Comissão de Assuntos Constitucionais, Direitos, Liberdades e Garantias': 'seguranca',
  'Comissão de Ambiente e Energia': 'ambiente',
  'Comissão de Orçamento, Finanças e Administração Pública': 'estado', 'Comissão de Negócios Estrangeiros e Comunidades Portuguesas': 'estado',
  'Comissão de Assuntos Europeus': 'estado', 'Comissão da Reforma do Estado e Poder Local': 'estado',
  'Comissão de Transparência e Estatuto dos Deputados': 'estado'
};
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const THEME_BY = new Map(Object.entries(COMMITTEES).map(([n, t]) => [fold(n), t]));
export const themeOfCommittee = name => (name ? THEME_BY.get(fold(name)) ?? null : null);

// «iniciativa», not «lei»: most of what is followed is a bill or a resolution, not yet (or never) a law.
const ROLE = { partido: 'partido que segues', deputado: 'deputado que segues', iniciativa: 'iniciativa que segues', tema: 'tema que segues', entidade: 'que segues' };
/** Lower = stronger (the subject is the strongest line). */
const PRIO = { fim: 0, fase: 1, voto: 2, partido: 3, deputado: 3, nova: 4, tema: 5, entidade: 6 };
const ITEM_ORDER = { fim: 0, fase: 1, voto: 2, nova: 3 };

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const SITE = 'https://relator.pt';

/** Euros as the site writes them in a sentence: «850 €», «12 mil €», «1,2 M€». */
export function euros(x) {
  if (x >= 1e6) return `${(x / 1e6).toFixed(1).replace('.', ',').replace(/,0$/, '')} M€`;
  if (x >= 1e3) return `${Math.round(x / 1e3)} mil €`;
  return `${Math.round(x)} €`;
}

/**
 * The lines for one subscriber.
 *   days      the day files to report (already the ones after the last email)
 *   follows   [{ kind, ref }] as the server keeps them
 *   entities  nif → { name, recent: [{ published, euros }] } (the entity's buyer and supplier views together), for kind entidade
 *   sinceDay  contracts published after this day are new (YYYY-MM-DD)
 * → [{ kind, ref, label, role, text, url, prio }], strongest first.
 */
export function digestLines({ days, follows, entities = {}, sinceDay = '' }) {
  const want = k => new Set(follows.filter(f => f.kind === k).map(f => f.ref));
  const party = want('partido'), dep = want('deputado'), ini = want('iniciativa'), theme = want('tema');
  const sorted = [...days].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const titles = new Map();
  for (const d of sorted) for (const it of d.items) titles.set(it.ini, it);
  const out = [];

  for (const p of party) {
    const counts = { n: 0 }, signed = [];
    let only = null;
    for (const d of sorted) {
      const row = d.parties?.[p];
      for (const [i, , c] of row?.votes ?? []) { counts.n++; counts[c] = (counts[c] ?? 0) + 1; only = i; }
      for (const it of d.items) if (it.k === 'nova' && it.groups.includes(p)) signed.push(it);
    }
    if (counts.n) {
      const t = partyText(p, counts).slice(p.length + 1);
      const one = counts.n === 1 ? titles.get(only) : null;
      out.push({ kind: 'partido', ref: p, label: p, role: ROLE.partido, text: one ? `${t}: ${one.title}` : t, url: one ? `${SITE}/iniciativa/${one.ini}` : `${SITE}/partido/${p.toLowerCase()}`, prio: PRIO.partido });
    }
    if (signed.length) {
      const one = signed.length === 1 ? signed[0] : null;
      out.push({ kind: 'partido', ref: p, label: p, role: ROLE.partido, text: one ? `nova iniciativa: ${one.title}` : `assinou ${plural(signed.length, 'iniciativa nova', 'iniciativas novas')}`, url: one ? `${SITE}/iniciativa/${one.ini}` : `${SITE}/partido/${p.toLowerCase()}`, prio: PRIO.nova });
    }
  }

  // A deputy: the new initiatives they signed (day files name them: `deputies`, the official name). Reads like a party's line:
  // «Rui Tavares assinou uma iniciativa nova: <title>».
  for (const id of dep) {
    const signed = [];
    let name = null;
    for (const d of sorted) for (const it of d.items) if (it.k === 'nova' && (it.deps ?? []).includes(id)) { signed.push(it); name = d.deputies?.[id] ?? name; }
    if (!signed.length) continue;
    const one = signed.length === 1 ? signed[0] : null;
    out.push({ kind: 'deputado', ref: id, label: name ?? 'Deputado', role: ROLE.deputado, text: one ? `assinou uma iniciativa nova: ${one.title}` : `assinou ${plural(signed.length, 'iniciativa nova', 'iniciativas novas')}`, url: one ? `${SITE}/iniciativa/${one.ini}` : `${SITE}/deputado/${id}`, prio: PRIO.deputado });
  }

  for (const i of ini) {
    // The law's latest news: its last day, the strongest change of that day.
    let best = null;
    for (const d of sorted) for (const it of d.items) if (it.ini === i) {
      if (!best || d.day > best.day || ITEM_ORDER[it.k] < ITEM_ORDER[best.it.k]) best = { day: d.day, it };
    }
    if (best) out.push({ kind: 'iniciativa', ref: i, label: best.it.title, role: ROLE.iniciativa, text: best.it.t, url: `${SITE}/iniciativa/${i}`, prio: PRIO[best.it.k] });
  }

  for (const t of theme) {
    const novas = new Map(), voted = new Map();
    for (const d of sorted) for (const it of d.items) {
      if (themeOfCommittee(it.com) !== t) continue;
      if (it.k === 'nova') novas.set(it.ini, it);
      else if (it.votes.length) voted.set(it.ini, it);
    }
    for (const k of novas.keys()) voted.delete(k);
    const n = novas.size + voted.size;
    if (!n) continue;
    const one = n === 1 ? [...novas.values(), ...voted.values()][0] : null;
    const parts = [novas.size ? plural(novas.size, 'iniciativa nova', 'iniciativas novas') : '', voted.size ? plural(voted.size, 'votada', 'votadas') : ''].filter(Boolean);
    out.push({ kind: 'tema', ref: t, label: THEME_LABEL[t] ?? t, role: ROLE.tema, text: one ? `${one.title}: ${one.t}` : `tem ${parts.join(' e ')}`, url: one ? `${SITE}/iniciativa/${one.ini}` : `${SITE}/tema/${t}`, prio: PRIO.tema });
  }

  for (const f of follows.filter(x => x.kind === 'entidade')) {
    const e = entities[f.ref];
    const news = (e?.recent ?? []).filter(r => r.published > sinceDay);
    if (!news.length) continue;
    const sum = news.reduce((s, r) => s + (r.euros ?? 0), 0);
    out.push({ kind: 'entidade', ref: f.ref, label: e.name, role: ROLE.entidade, text: `${plural(news.length, 'contrato novo', 'contratos novos')}: ${euros(sum)}`, url: `${SITE}/entidade/${f.ref}`, prio: PRIO.entidade });
  }

  // Official titles can run to 300 characters: a line names the thing, the page has the rest.
  for (const l of out) l.label = cut(l.label.trim().replace(/\s+/g, ' '), LABEL_MAX);
  return out.sort((a, b) => a.prio - b.prio);
}

const LABEL_MAX = 90;
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The subject: the strongest line, short, and the count of the rest. An initiative leads with what happened, since its title is long
 * («Publicada no Diário da República: Lei das rendas · e mais 2 novidades»); a party, a theme or a company leads with its name.
 */
export function subjectOf(lines) {
  if (!lines.length) return '';
  const top = lines[0], rest = lines.length - 1;
  const head = cut(top.kind === 'iniciativa' ? `${upper(top.text)}: ${top.label}` : top.kind === 'entidade' ? `${top.label}: ${top.text}` : `${top.label} ${top.text}`, 72);
  return rest ? `${head} · e mais ${plural(rest, 'novidade', 'novidades')}` : head;
}
