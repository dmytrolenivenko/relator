/*
 * Cofre: AI input for the lobby reading. Each contribution or official opinion sent to Parliament on an XVII initiative, with the
 * initiative's title and summary and an excerpt of the document (start, where the sender and subject are, and end, where the
 * conclusion usually is). Senders that look like private persons are not named in the pack: only «pessoa singular?».
 * Output: .work/cofre/ai-in/lobby-<k>.json (6 packs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { HOME, WORK, DATA, loadLegislature, readJson } from './lib.mjs';

const RAW = path.join(HOME, '.work/raw/lobby');
const ix = readJson(path.join(RAW, 'index.json'));
const INI = new Map(loadLegislature('XVII').map(i => [i.id, i]));
const RES = readJson(path.join(DATA, 'resumos.json')).items || {};
const ORG = /associa|ordem|sindica|federa|confedera|conselho|comiss|autoridade|instituto|direc|direç|dire[cç][aã]o|secretaria|minist|tribunal|provedor|banco|universidade|faculdade|centro|funda[cç]|uni[aã]o|liga|movimento|cooperativa|c[aâ]mara|munic|freguesia|assembleia|ag[eê]ncia|entidade|servi[cç]o|apav|deco|cgtp|ugt|amnistia|cruz vermelha|academia|observat|plataforma|rede|grupo|alliance|genspect|sociedade|empresa|s\.a\.|lda|ipss|ong|n[uú]cleo|clube|colectivo|coletivo|apre|anmp|anafre|anam|cip|ccp|cap\b|cnis|ani\b|aicep|adpc|ers\b|erse|anacom|cmvm|asf\b|inem|dgs\b|ine\b|igac|cnpd|cne\b|csm\b|pgr\b|oa\b|omv|opp|ordem/i;
const clean = w => w.replace(/^(contributo|parecer)\s*(-|–|da|de|do|dos|das)?\s*/i, '').replace(/\s*remetido pelo.*$/i, '').trim();
const items = [];
for (const x of ix) {
  const f = path.join(RAW, `${x.n}.txt`); if (!fs.existsSync(f)) continue;
  const txt = fs.readFileSync(f, 'utf8').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim(); if (txt.length < 200) continue;
  const i = INI.get(String(x.ini)); if (!i) continue;
  const name = clean(x.who).replace(/^espont[aâ]neo\s*(-|–)?\s*/i, ''); const person = !ORG.test(name) && !/\b[A-Z]{2,}\b/.test(name) && name.split(/\s+/).length <= 5;
  items.push({ n: x.n, kind: x.kind, spontaneous: x.spontaneous, who: person ? 'pessoa singular?' : name,
    ini: { id: i.id, title: i.title, plain: RES[i.id]?.plainTitle || null, authors: i.authors },
    text: txt.length <= 2600 ? txt : txt.slice(0, 1800) + '\n[…]\n' + txt.slice(-800) });
}
const K = 6, per = Math.ceil(items.length / K);
fs.mkdirSync(path.join(WORK, 'ai-in'), { recursive: true });
for (let k = 0; k < K; k++) fs.writeFileSync(path.join(WORK, 'ai-in', `lobby-${k + 1}.json`), JSON.stringify(items.slice(k * per, (k + 1) * per), null, 1));
console.log('lobby items', items.length, '· persons hidden', items.filter(x => x.who === 'pessoa singular?').length, '· packs', K, 'of', per);
