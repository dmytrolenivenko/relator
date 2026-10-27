/**
 * derived-key.mjs — relator.pt
 *
 * The cache key of web/public/derived/ in the CI jobs (docs/build-spec-dinheiro.md §11): the rules version of derived.mjs and of
 * contracts.mjs, and the month. Monthly like contracts.mjs, on purpose: IMPIC republishes every zip weekly, and a key on each file's
 * date would force a full refresh (and a new archived copy of every zip) every week. Within a month a hit restores derived/ and nothing
 * is downloaded; the first run of a new month, or a branch's first run, misses and refreshes contracts and derived together.
 *
 * Prints `key=<key>` (to $GITHUB_OUTPUT when set).
 */
import fs from 'node:fs';
import path from 'node:path';
import { LIVE_DIR } from './lib/official.mjs';
import { DERIVED_RULES_VERSION } from './lib/constants.mjs';

const idx = path.join(LIVE_DIR, 'contratos', 'index.json');
const contractsRules = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')).rulesVersion ?? 0 : 0;
const key = `derived-v${DERIVED_RULES_VERSION}-c${contractsRules}-${new Date().toISOString().slice(0, 7)}`;
console.log(`key=${key}`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `key=${key}\n`);
