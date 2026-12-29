# Email alerts: the runbook

Everything about running the «Seguir» email alerts: where each piece lives, every secret and where its copy is, what was done
and when, what is left, and what to do when something goes wrong. No secret value is written here, only names.

Related: the plan and its history [`ToDo/plano-seguir-email.md`](ToDo/plano-seguir-email.md); what is stored and the privacy risks
[`avisos-riscos.md`](avisos-riscos.md); the code `worker/follow.mjs` (sign-up, private page), `dispatch.mjs` (sending), `webhook.mjs`
(bounces), `mail.mjs` (the emails), `digest.mjs` (the lines), `worker/migrations/` (the tables).

## 1. State (update this list whenever something changes)

**Done**

| When | What | Who |
|---|---|---|
| 23-12-2026 | Turnstile widget `relator-avisos` (relator.pt); DMARC record; Resend account, domain `avisos.relator.pt` verified in the EU (Ireland, eu-west-1), send-only API key | Owner |
| 24-12-2026 | F1–F6 built: events, Seguir everywhere, the Worker's alerts, sending, privacy page, risk page; QA pass | Claude |
| 28-12-2026 | 12-month cleanup of unsubscribed and bounced addresses (`stopped_at`) | Claude |
| 28-12-2026 | Deploy token (`CLOUDFLARE_API_TOKEN` in GitHub) given *Account · D1 · Edit* | Owner |
| 28-12-2026 | Resend: open and click tracking off; webhook to `https://relator.pt/api/email-events` (`email.bounced`, `email.complained`) | Owner |
| 28-12-2026 | Old database (Western Europe hint, empty) deleted; `relator-avisos` created again with `--jurisdiction eu`, id in `wrangler.jsonc` | Claude |
| 28-12-2026 | All five Worker secrets set: `TOKEN_SECRET`, `DISPATCH_SECRET`, `TURNSTILE_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` | Claude |
| 28-12-2026 | GitHub repo secret `DISPATCH_SECRET` set | Claude |
| 28-12-2026 | Fake-live test of the merged release (local Worker runtime, local database, real data of 16→17-12, real Turnstile test widget, real Resend to its test inbox; 5 readers, phone and PC, two days). Found and fixed: a deleted row's id was given to the next sign-up, so an old link could open someone else's page (now `AUTOINCREMENT`) | Claude |
| 28-12-2026 | The id fix merged to `release` and pushed. Repo made **public** for a while (free Actions minutes; no secret in its history, checked; the commit emails are visible). Making it private again later does not remove copies made meanwhile | Claude |

**Left, in order**

1. **Owner:** check Resend's DPA covers transfers outside the EU (risk page §5 point 2).
2. **Claude:** commit the work (branch `percurso-9`). **Owner:** merge to `release`. The deploy then creates the tables in the
   database, the Worker goes live with the alerts, and the daily data run starts sending.
3. **F7:** a week of real emails to the owner alone, then the playtest panel (plan §8).

## 2. Where everything lives

| Piece | Where | Notes |
|---|---|---|
| Database | Cloudflare D1 `relator-avisos`, id `3093e159-8bb3-41c7-96bd-f0597eefa4ac` | **EU jurisdiction**: stored and processed only in the EU (it runs in EEUR). Chosen at creation, cannot be changed. Tables come from `worker/migrations/`, applied by the deploy |
| The Worker | Cloudflare Worker `relator` (`wrangler.jsonc`) | Only `/api/*` runs code; the rest is the static site |
| Anti-robot box | Cloudflare Turnstile `relator-avisos`, site key `0x4AAAAAAG-ddvMlvpt-UUTm` | The site key is public (in the code). Other hosts use Cloudflare's test key |
| Email sending | Resend, domain `avisos.relator.pt`, EU region; sender `Relator <avisos@avisos.relator.pt>` | Tracking must stay **off** (the privacy page promises no pixels or tracked links) |
| Bounce reports | Resend webhook → `https://relator.pt/api/email-events` | Events `email.bounced`, `email.complained` |
| Daily send | `.github/workflows/deploy-prod.yml`, step «Email alerts of the day» (`tools/dispatch.mjs`) | Runs after the data is live |
| Fallback send | Cron Trigger `0 14 * * *` (14:00 UTC) in `wrangler.jsonc` | Sends what the morning missed; never twice to anyone |
| Tables migration | `deploy-prod.yml`, step before «Deploy to Cloudflare Workers» | Needs the deploy token's D1 Edit right |

## 3. Secrets

On the Worker they cannot be read back, by anyone. That is why each one made here also has a copy in a Windows user
environment variable on the owner's PC (Start → "Edit environment variables for your account").

| Name on the Worker | What it does | The copy (Windows user variable) | If it changes |
|---|---|---|---|
| `TOKEN_SECRET` | Makes every private link `relator.pt/eu/…` | `RELATOR_TOKEN_SECRET` | **Every private link stops working**, including those in old emails. Never change it, unless it leaked |
| `DISPATCH_SECRET` | Only the holder may start the day's send (`POST /api/dispatch`) | `RELATOR_DISPATCH_SECRET`; also the GitHub repo secret `DISPATCH_SECRET` | Set the same value in both places, or the daily send gets 401 (the 14:00 fallback still sends) |
| `TURNSTILE_SECRET` | Checks the anti-robot box | `RELATOR_TURNSTILE_SECRET` | Must match the Turnstile widget |
| `RESEND_API_KEY` | Sends the emails | `RESEND_API_KEY` | Must be a valid Resend key |
| `RESEND_WEBHOOK_SECRET` | Checks that bounce reports come from Resend | `RESEND_WEBHOOK_SECRET` | Must match the webhook in Resend |

Other variables on the owner's PC used for this work: `CLOUDFLARE_RELATOR_FULLPERMISSON` (spelled so; a Cloudflare token for
setup work: databases, secrets), `GH_TOKEN` (GitHub API).

Without `TOKEN_SECRET` the alert endpoints answer 503 «indisponível» and nothing is sent. Without `RESEND_API_KEY` sign-ups still
work but no email leaves. Without `DISPATCH_SECRET` only the 14:00 fallback sends.

## 4. How to

Each command runs in PowerShell from `c:\repos\relator`. The first line of each gives wrangler the setup token:

```powershell
$env:CLOUDFLARE_API_TOKEN = [Environment]::GetEnvironmentVariable('CLOUDFLARE_RELATOR_FULLPERMISSON','User')
```

**Set (or set again) one Worker secret from its copy**, for example the webhook one. Each set republishes the live Worker with
the same code; visitors notice nothing.

```powershell
[Environment]::GetEnvironmentVariable('RESEND_WEBHOOK_SECRET','User') | npx -y wrangler@4.147.0 secret put RESEND_WEBHOOK_SECRET --name relator
```

**List the Worker's secrets** (names only): `npx -y wrangler@4.147.0 secret list --name relator`

**How many people are subscribed** (counts only):

```powershell
npx -y wrangler@4.147.0 d1 execute relator-avisos --remote --command "SELECT status, COUNT(*) n FROM subscriber GROUP BY status"
```

**Today's sending** (counts by status): the same command with
`"SELECT status, COUNT(*) n FROM delivery WHERE day = date('now') GROUP BY status"`.

**Stop all emails at once** (an emergency): `npx -y wrangler@4.147.0 secret delete RESEND_API_KEY --name relator`. Nothing is
sent; sign-ups still answer. To restart, set it again from its copy (above).

**Restoring the database from a backup** (Time Travel) brings back older row numbers, so a link made after the restore point could
one day open a new reader's page. After a restore, set a new `TOKEN_SECRET` (every link stops; readers ask for theirs again in Seguir).

**Test it like live, on this PC**: `npx -y wrangler@4.147.0 dev --local` from the repo root after `ng build`, with test values in a
`.dev.vars` file (never committed; Turnstile test secret `1x0000000000000000000000000000000AA`); the scripts of the 28-12 run sent
mail only to `delivered+<name>@resend.dev`, Resend's test inbox.

**Database details** (region, jurisdiction, size): `npx -y wrangler@4.147.0 d1 info relator-avisos`

**The GitHub secret** can be changed only in the repo's Settings → Secrets and variables → Actions, or through the API (it must be
encrypted with the repo's public key; Claude did it with `libsodium-wrappers`).

## 5. What runs by itself

- **Every morning**, after the data run puts the new data live: the day's events are written (`tools/events.mjs`), then
  `tools/dispatch.mjs` asks the Worker to send, in batches of 10, at most one email per person per day. Weekly readers get theirs
  on Mondays.
- **The first batch of each day** also deletes send records older than 12 months, and the addresses that stopped (unsubscribed or
  bounced) 12 months ago, with their list and consent lines, as «Apagar tudo» does (one line with the email's hash stays as proof).
- **On every sign-up**, requests not confirmed within 48 hours are deleted.
- **At 14:00 UTC** the cron sends whatever the morning missed.
- **When Resend reports** a hard bounce or a spam complaint, that address gets nothing more.
