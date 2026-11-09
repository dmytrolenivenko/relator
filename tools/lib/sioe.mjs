/**
 * sioe.mjs — relator.pt
 *
 * SIOE, the register of public-sector entities (DGAEP): the one official list of which NIFs are municípios. Used only by the
 * Raio-X do município (docs/dinheiro/build-spec.md §3.4), and only with VP_SIOE=1: the licence is unstated until the DGAEP
 * answers (decision D-1), so this is built and tested but never run by default.
 *
 * One anonymous login and ONE export request per build (the site's WAF blocked 6 consecutive pages of 500: never page, never
 * search). The export is a 35 MB CSV with ~1 450 columns, most of them directors' names, CVs and contacts: only twelve named
 * columns are ever read, and no raw copy is kept (it would hold personal data).
 */
import crypto from 'node:crypto';
import { SIOE_SUBSECTORS } from './constants.mjs';
import { checkDigit } from './base.mjs';

export const SIOE_SITE = 'https://sioe.dgaep.gov.pt';
export const SIOE_KEEP = {
  code: 'Código SIOE', class: 'Classe', situation: 'Situação atual', name: 'Designação', acronym: 'Sigla', nipc: 'NIPC',
  ministry: 'Ministério/Secretaria Regional', subsector: 'Subsetor Contas Nacionais', scope: 'Âmbito', territorial: 'Âmbito Territorial',
  type: 'Tipo de Entidade', dependency: 'Tipo de Dependência'
};
const EXPECTED_ROWS = 6309, ROWS_TOLERANCE = 0.05;

/**
 * A body SIOE says has ended («Situação atual»: Extinta, Inativa, Dissolvida, Encerrada, Liquidada): it answers to no ministry today.
 * Any other value (Ativa, Em extinção, Em reestruturação, empty, one never seen) counts as live: only a state that says the body has
 * ended cuts a link, so a new spelling can never drop a ministry by itself (the build logs every value it met).
 */
export const isEnded = situation => /^(extint|inativ|inactiv|dissolvid|encerrad|liquidad)/.test(String(situation ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase());
/** Live bodies' rows first (each group in its own order): a NIPC listed for an ended body and for its live successor takes the live one. */
export const liveFirst = entities => [...entities.filter(e => !isEnded(e.situation)), ...entities.filter(e => isEnded(e.situation))];
/** «Situação atual» values and how many rows carry each, for the build log. */
export function situations(entities) {
  const out = new Map();
  for (const e of entities) { const s = String(e.situation ?? '').trim() || '(vazio)'; out.set(s, (out.get(s) ?? 0) + 1); }
  return out;
}

/** CSV with `;` delimiters, quoted fields with "" escapes, quoted fields may hold newlines. Yields arrays of strings. */
export function* csvRows(text, delimiter = ';') {
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') yield row;
      row = [];
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); yield row; }
}

/** The kept columns of every entity, found by header NAME (trimmed: the first header has a leading space). Never touches another column. */
export function parseSioe(text) {
  const rows = csvRows(text.replace(/^﻿/, ''));
  const header = rows.next().value?.map(h => h.trim());
  if (!header) throw new Error('SIOE: empty export');
  const at = Object.fromEntries(Object.entries(SIOE_KEEP).map(([k, name]) => [k, header.indexOf(name)]));
  const missing = Object.entries(at).filter(([, i]) => i < 0).map(([k]) => SIOE_KEEP[k]);
  if (missing.length) throw new Error(`SIOE: columns missing from the export: ${missing.join(', ')}`);
  const out = [];
  for (const r of rows) out.push(Object.fromEntries(Object.entries(at).map(([k, i]) => [k, (r[i] ?? '').trim()])));
  if (Math.abs(out.length - EXPECTED_ROWS) > EXPECTED_ROWS * ROWS_TOLERANCE) throw new Error(`SIOE: ${out.length} entities (expected ${EXPECTED_ROWS} ±5%)`);
  return out;
}

/** The municípios: subsector code prefix S131322 (the code, never the text) and a valid 9-digit NIPC. */
export function municipiosOf(entities) {
  const seen = new Set();
  return entities
    .filter(e => e.subsector.startsWith(SIOE_SUBSECTORS.municipios) && /^\d{9}$/.test(e.nipc) && checkDigit(e.nipc))
    .filter(e => !seen.has(e.nipc) && seen.add(e.nipc))
    .map(e => ({ nif: e.nipc, name: e.name }))
    .sort((a, b) => (a.nif < b.nif ? -1 : 1));
}

/** One anonymous login and one export, as the site's own app does (shapes in spec §3.4). Returns the decoded text and its receipt. */
export async function fetchSioe(fetchImpl = fetch) {
  const cfg = await (await fetchImpl(`${SIOE_SITE}/config/production.json`)).json();
  const root = cfg.ROOT_API, appId = cfg.APP_DEFAULT_APPLICATION_ID;
  if (!root || !appId || !cfg.PATHS?.Auth?.Login || !cfg.PATHS?.Entity?.exportsearch) throw new Error('SIOE: the site config no longer has the API addresses');
  const login = await fetchImpl(root + cfg.PATHS.Auth.Login, {
    method: 'POST', headers: { 'Content-Type': 'application/json', applicationID: appId },
    body: JSON.stringify({ auth_type: 'public', auth_key: Buffer.from(appId).toString('base64') })
  });
  if (!login.ok) throw new Error(`SIOE: login answered ${login.status}`);
  const { access_token: token } = await login.json();
  const exp = await fetchImpl(root + cfg.PATHS.Entity.exportsearch, {
    method: 'POST', signal: AbortSignal.timeout(90_000),
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', applicationID: appId, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ format: 1, exportedPropertyGroups: [0], refDate: new Date().toISOString(), universeTypeId: 1, classId: 1 })
  });
  if (!exp.ok) throw new Error(`SIOE: export answered ${exp.status}`);
  const b64 = await exp.json();
  const bytes = Buffer.from(String(b64), 'base64');
  return {
    text: bytes.toString('utf8'),
    receipt: {
      id: 'sioe', name: 'DGAEP · SIOE · exportação de entidades', page: SIOE_SITE, url: `${SIOE_SITE} (exportação anónima, um pedido)`,
      licence: 'Licença não indicada pela DGAEP: sem reutilização fora desta página até haver resposta escrita',
      fileName: 'sioe-export.csv', copy: '', bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), fetchedAt: new Date().toISOString(),
      note: 'Não guardamos cópia: o ficheiro inclui nomes e contactos de dirigentes. Só lemos doze colunas, pelo nome.'
    }
  };
}
