/**
 * worker/index.mjs — relator.pt
 *
 * The Worker entry: only the default export. (workerd reads every named export of the entry module as an entrypoint class or handler, so the
 * helpers and constants live in lib.mjs, where tools/test can import them.) What it does and what it never stores: see lib.mjs.
 */
import { handle } from './lib.mjs';

export default { fetch: handle };
