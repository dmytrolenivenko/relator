/**
 * derived-key.mjs — relator.pt
 *
 * The cache key of web/public/derived/ in the CI jobs (docs/dinheiro/build-spec.md §11): the rules version of derived.mjs and the month.
 * Monthly on purpose: IMPIC republishes every zip weekly, and a key on each file's date would force a full refresh (and a new archived
 * copy of every zip) every week. Within a month a hit restores derived/ and nothing is downloaded; the first run of a new month, a branch's
 * first run, or new rules (DERIVED_RULES_VERSION) miss and rebuild it.
 *
 * Prints `key=<key>` (to $GITHUB_OUTPUT when set).
 */
import fs from 'node:fs';
import { DERIVED_RULES_VERSION } from './lib/constants.mjs';

const key = `derived-v${DERIVED_RULES_VERSION}-${new Date().toISOString().slice(0, 7)}`;
console.log(`key=${key}`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `key=${key}\n`);
