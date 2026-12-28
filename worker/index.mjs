/**
 * worker/index.mjs — relator.pt
 *
 * The Worker entry: only the default export. (workerd reads every named export of the entry module as an entrypoint class or handler, so the
 * helpers and constants live in lib.mjs, where tools/test can import them.) What it does and what it never stores: see lib.mjs.
 * `scheduled` is the 14:00 UTC fallback of the email alerts (wrangler.jsonc triggers; dispatch.mjs): it sends whatever the morning's
 * dispatch did not (the data run late or failed), and never twice to anyone.
 */
import { handle } from './lib.mjs';
import { dispatchAll } from './dispatch.mjs';

export default {
  fetch: handle,
  scheduled(_event, env, ctx) {
    if (!env.DB || !env.TOKEN_SECRET || !env.ASSETS) return;
    ctx.waitUntil(dispatchAll(env).catch(() => { /* the next run tries again; nothing is sent twice */ }));
  }
};
