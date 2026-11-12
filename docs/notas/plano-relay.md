# Plan: the relay worker (official sites that refuse GitHub's runners)

Status 12-11-2026: **plan. The Worker code exists but is half-wired and nothing is deployed.** Written after the daily job's
step `parties.mjs` failed with `ECONNREFUSED 37.97.134.161:443` (the Tribunal Constitucional) after 152 s and kept its
published copy.

## 1. The problem

- The daily job runs on a GitHub-hosted runner: a throw-away VM in Azure's datacenters with a shared, rotating IP.
- Some official sites refuse those ranges (a firewall or WAF against datacenter traffic). Seen so far:
  `www.tribunalconstitucional.pt` (29–30 Oct, 12 Nov 2026) and `www.parlamento.pt` (28 Oct 2026, a minute or more at a time).
- From a home or office connection the same sites answer normally (12 Nov 2026: both HTTP 200, the TC on the very IP the runner
  was refused on). So the block is about **where the request comes from**, not about our code.
- Today's fallback is safe but stale: the step keeps its published copy, the job turns red after the deploy. The register of
  parties changes a few times a year, so staleness is cheap; the cost is a red job and a hand re-run.

## 2. Decisions already taken

- **The daily job runs once a day (05:00 UTC).** The 13:00 catch-up cron was removed on 12-11-2026: a source that stayed on its
  copy is asked again the next day, or by a manual run. The relay is what makes that acceptable.
- **No official substitute exists for the TC register.** Parliament's open data (Informação Base, Composição de Órgãos) covers
  only parties with seats; the TC list is what adds the registered parties without seats. Nothing was found on dados.gov.pt.
  So the fix is about **how** we reach the TC, not **which** source we read.
- **The relay is a fallback, not the main path.** It is used only after a direct fetch failed to connect.

## 3. What the relay is

A Cloudflare Worker (`relay/index.mjs`, about 20 lines) that fetches an official page for the runner, from Cloudflare's IPs:

```
direct:  runner ───────────────────────────► official site     refused
relay:   runner ──► Cloudflare Worker ─────► official site     other IP
```

Guards already in the code: GET only; header `x-relay-token` must equal the secret `RELAY_TOKEN` (else 401); `url` must be
`https:` and its host in an allow-list (else 403): `www.tribunalconstitucional.pt`, `app.parlamento.pt`, `www.parlamento.pt`.
Free plan (100 000 requests/day) is far more than the ~100 a day the job makes. No logs kept (`observability` off).

## 4. What is built and what is not (checked 12-11-2026)

| Piece | State |
|---|---|
| `relay/index.mjs`, `relay/wrangler.jsonc` | written, **untracked in git** (`?? relay/`), never deployed |
| `viaRelay(url)` in `tools/lib/official.mjs` | written (uncommitted) but **never called**: `download()` does not use it |
| `RELAY_URL` / `RELAY_TOKEN` env in `deploy-prod.yml` | only in the uncommitted working copy; HEAD has none |
| GitHub secrets `RELAY_URL`, `RELAY_TOKEN` | unknown (cannot be read from here) |
| Cloudflare Worker `relator-relay` | not known to be deployed |

So today the relay cannot fire, whatever is configured: step B below is what connects it.

## 5. Steps

### A. Prove the idea before wiring anything (10 min)
1. `cd relay && npx wrangler login` (once; opens the browser), then `npx wrangler deploy`. It prints
   `https://relator-relay.<subdomain>.workers.dev`.
2. Pick a long random token; keep it in the password manager. `npx wrangler secret put RELAY_TOKEN`, paste it.
3. From your PC, put the token in an env var (never in a command line pasted to a chat) and test:
   `curl -H "x-relay-token: $RELAY_TOKEN" "$RELAY_URL?url=https://www.tribunalconstitucional.pt/tc/partidos.html"`.
   - Table of parties comes back → Cloudflare is **not** blocked by the TC; go on.
   - Error / empty / HTTP ≥ 400 from the upstream → the TC blocks Cloudflare too; **stop here** and go to §7 (plan B).
4. Test the two guards: no token → 401; `?url=https://example.com` → 403.

Note this proves Cloudflare reaches the TC from the Worker's own network, which is the same network the job will use through
the relay, so it is a fair test of step C without a GitHub run.

### B. Wire it into the download (code, small)
In `download()` (`tools/lib/official.mjs`), in the `catch` where the last network try is exhausted:
1. If the failure is a connection failure (`network` is true) and `viaRelay` is configured, call `viaRelay(url)` **once**
   before `markDown(host)` and `throw unreachable(err)`; if it returns a buffer, write it to the run cache exactly as a direct
   download would (same `cached` + `.url` files) and return it.
2. Try the relay **after the first** `ECONNREFUSED`, not after all five tries: a refusal that has already repeated minutes
   apart will not clear in the next 150 s, and the job should not wait 152 s to learn that. (Keep the retries when there is no relay.)
3. Check `contentType` is carried over (it is: `buf.contentType`), so the logo download check in `parties.mjs` still sees an image
   and not an error page.
4. Never let a relay answer through unchecked: it must be the same bytes the site would give. The receipt's SHA-256 is of the
   bytes as received, so a relayed file is checked by the same parser as a direct one; an HTML error page already fails
   `parties.mjs`'s "row cannot be read" rule loudly instead of being published.
5. Log it: `↻ <url>: refused directly, read through the relay` (already in `viaRelay`) so the run summary shows which sources
   used it.
6. Unit test with a hand-written fake (no mocking library): direct fetch refused → relay answers → buffer returned and cached;
   direct refused + relay 401/500 → same `unreachable` error as today; relay unset → today's behaviour exactly.

### C. Configure the job
1. Commit `deploy-prod.yml` with `RELAY_URL: ${{ secrets.RELAY_URL }}` and `RELAY_TOKEN: ${{ secrets.RELAY_TOKEN }}` on the
   `npm run data` step.
2. GitHub → Settings → Secrets and variables → Actions: `RELAY_URL`, `RELAY_TOKEN` (the same token as in the Worker).
3. Commit `relay/` (it is untracked). It has no dependency of its own: `wrangler` runs through `npx`.

### D. Allow-list: only what actually fails
The Worker allows 3 hosts. The pipeline also reads `www.cne.pt`, `www.portaldoeleitor.pt`, `dados.gov.pt`,
`www.base.gov.pt`, `ec.europa.eu`, `transparency-register.europa.eu`, `eur-lex.europa.eu`, `debates.parlamento.pt`,
`sioe.dgaep.gov.pt`, `www.gov.pt`. **Do not add them now.** Each host added widens what a stolen token could fetch. Add a host
only after a run shows it refused (`ECONNREFUSED`) and the log says so.

### E. Verify on the real runner
1. Run `deploy-prod.yml` by hand (`workflow_dispatch`).
2. In step "Download official data", expect either no relay line (the TC answered directly) or
   `↻ https://www.tribunalconstitucional.pt/tc/partidos.html: refused directly, read through the relay`.
3. Check `parties.json` was **not** flagged as "from its last copy" and `.data-skipped.md` is empty.
4. Look at the next three daily runs. Success criterion: no red job caused by `ECONNREFUSED` for a host in the allow-list.

## 6. Risks and how each is handled

| Risk | Handling |
|---|---|
| The TC blocks Cloudflare too | §A.3 finds out first, before any code is changed. Then §7. |
| The token leaks (it is in a GitHub secret and a Worker secret) | The Worker is not an open proxy: 3 hosts, GET only, so the worst case is someone reading three public official sites through our Worker. Rotate with `wrangler secret put` + the GitHub secret. |
| Cloudflare Worker `fetch` is refused by a site for another reason | The relay returns the upstream status; `viaRelay` logs `HTTP <status>` and returns null → today's fallback (published copy). Never worse than now. |
| A relayed error page is parsed as data | The parsers reject unreadable pages (`parties.mjs` throws on a row it cannot read); step failure keeps the published data. |
| The relay hides a real outage of the site | The log line says "read through the relay" only when the relay returned the page; if both fail the step ends `unreachable` as today. |
| Docs go stale | `docs/arquitetura.md`, `docs/fluxos/job-diario.html`, `data-flow.html` and `tools/README.md` get a line on the relay in the same change as step B/C. |

## 7. Plan B, if the TC blocks Cloudflare too

In this order (cheapest first):
1. **Wait it out.** Blocks have lasted minutes, not days; once a day the job asks again.
2. **A small VPS in Portugal** (a few euros a month) running the same ~20-line relay behind the same token. Same code, other IP
   range; only `RELAY_URL` changes.
3. **A self-hosted runner** (an always-on machine with a normal IP) for the data step only. Free but it must stay on.
4. **Run the one step from your PC** and commit the result. Works but is manual, against the automation-only rule: last resort.

## 8. Not decided

- Whether to cache the TC register for longer on the runner (the page changes a few times a year). Not needed if the relay works.
- Whether a failed direct attempt should still wait the full 150 s when a relay is configured (§B.2 proposes: no).
