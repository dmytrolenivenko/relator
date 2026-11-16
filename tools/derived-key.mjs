/**
 * derived-key.mjs — relator.pt
 *
 * The cache key of web/public/derived/ in the CI jobs (docs/dinheiro/build-spec.md §11): the rules version of derived.mjs and the week
 * (its Monday, lib/constants.mjs derivedWeek). Weekly because IMPIC republishes every BASE zip weekly. Within a week a hit restores
 * derived/ and nothing is downloaded; the first run of each Monday, a branch's first run, or new rules (DERIVED_RULES_VERSION) miss and
 * rebuild it.
 *
 * Prints `key=<key>` (to $GITHUB_OUTPUT when set).
 */
import fs from 'node:fs';
import { DERIVED_RULES_VERSION, derivedWeek } from './lib/constants.mjs';

const key = `derived-v${DERIVED_RULES_VERSION}-${derivedWeek()}`;
console.log(`key=${key}`);
// The week itself too: the weekly slow sources (lib/weekly.mjs) keep their "fetched this week" marks in a cache named after it.
console.log(`week=${derivedWeek()}`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `key=${key}\nweek=${derivedWeek()}\n`);
