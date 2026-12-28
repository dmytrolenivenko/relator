# Plano: Seguir por email + a tua página (sem registo)

Written 23-12-2026 from a chat with the owner. Nothing built. Replaces the "Public follows" row of
[`arquitetura.md` §4](../arquitetura.md) and E2's "then paid: an SMS or email" in
[`funcionalidades.md`](../funcionalidades.md): following by email is **free**.

## State (24-12-2026)

**F1 and F2 built, not committed** (waiting for the owner's look): `tools/events.mjs` + `lib/events.mjs` + `tools/test/events.test.mjs`, the step in
`deploy-prod.yml`; «Seguir» for parties, laws, themes (and companies, as before) in the browser, `/seguir` with every kind, «Seguir estes
partidos» on the Vota tu results (`tools/test/follow-rules.test.mjs`). Not in events (on purpose): `contrato` (companies keep the rule `/seguir`
already had).

**F3 built, not deployed** (24-12-2026): `worker/follow.mjs` (the seven endpoints), `worker/mail.mjs` (Resend, the confirmation and
link emails), `worker/migrations/0001_avisos.sql`, the `DB` binding in `wrangler.jsonc`, a migration step before the deploy in
`deploy-prod.yml`, `tools/test/worker-follow.test.mjs` (on the real migration, Node's SQLite: `tools/test/lib/d1.mjs`). Choices made
while building it:
- **Sender** `Relator <avisos@avisos.relator.pt>`: Resend sends only from the verified domain (`avisos.relator.pt`); Q4's
  `avisos@relator.pt` would need `relator.pt` itself verified at Resend.
- **A link sent again does not kill the old one**: `next_token_hash` holds it, and the old link stops only once the new one is used, so a
  stranger typing your email cannot lock you out. «Gerar novo link» (`/api/follow` `newLink`) stops both.
- **A subscribe form with an address already confirmed changes nothing**: it sends the link to the page (where «Gerir» is). Only a
  pending address takes the form's list again.
- **Day limit**: `link_day`/`link_n` on `subscriber` (3 confirmation or link emails a day); over it, nothing changes and the last
  link sent keeps working.
- `/api/follow` is «Gerir»: `add`, `remove`, `frequency`, `political` (given or withdrawn: withdrawn deletes every party and
  deputy), `receive` (stop / back on), `newLink`. Consent actions add `political_withdraw` and `delete` to §5's list.

Before it goes live (owner): the secrets `TURNSTILE_SECRET` and `RESEND_API_KEY` on the Worker (adding one publishes it), and
`D1: Edit` on the deploy token `CLOUDFLARE_API_TOKEN` for the migration step (without it the step fails, the site still deploys,
the alerts answer 503). Nothing on the site calls these endpoints until F4.

**F4 built, not deployed** (24-12-2026): `/seguir` ends with «Receber por email» (`features/follow/avisos-form.component.ts`: email,
frequency, the consent box, the political box only when a party is followed, Turnstile loaded only once the form opens, «Já confirmou?
Receber o link outra vez»); `/confirmar` (`confirm.component.ts`: one «Confirmar» tap, then the link to keep, the token taken out of
the address); `/eu/:token` (`eu.component.ts`: the `/seguir` screen with the server's list + «Gerir»: frequency, political consent
given or withdrawn, stop/resume, copy, «Gerar novo link», «Apagar tudo» with a second tap). The device keeps the link
(`relator.avisos.v1`, `core/reader/avisos.service.ts`), every «Seguir» tap then syncs. Pure rules: `core/reader/avisos-rules.ts`
(`tools/test/avisos-rules.test.mjs`). Choices made:
- **Joining two devices**: the server's list joins the browser's (named from `parties.json` / `activity.json` / `THEMES`); the
  browser's own extras go up **only the first time** a device is linked, so a follow removed on one phone does not come back from another.
  A follow the server does not hold (a party without the consent) is marked «Só neste aparelho».
- **CSP**: `script-src` and `frame-src` gain `https://challenges.cloudflare.com` on every page (the app reaches `/seguir` without a new
  document); `tools/test/e2e/cdp.mjs` allows exactly that. `/eu/*` and `/confirmar`: `Referrer-Policy: no-referrer`,
  `X-Robots-Tag: noindex`; also the meta tags in the app. Nothing on these pages is counted.
- **Turnstile on other addresses** (localhost, the master preview) uses Cloudflare's always-passing test key; the live Worker's secret
  refuses it, so the preview cannot subscribe until the preview's host is added to the widget (or the preview gets the test secret).
- The privacy page's Seguir sentence now says the list reaches the server only after asking for email (the full section is F6).
- Not yet: deputies (no «Seguir» on deputy pages yet, Q2).

**F5 built, not deployed** (24-12-2026): `worker/digest.mjs` (the lines: one per thing followed, strongest first, ≤ 5 + «e mais N na tua
página», the subject; parties' words from `tools/lib/events.mjs` `partyText`, imported as is), `alertEmail` in `mail.mjs` (with
`List-Unsubscribe` + `List-Unsubscribe-Post`), `worker/dispatch.mjs` (`POST /api/dispatch` with `DISPATCH_SECRET`, batches of 10
with a cursor, and `scheduled` at 14:00 UTC in `index.mjs`), `worker/webhook.mjs` (`POST /api/email-events`, Svix signature),
`tools/dispatch.mjs` (the last step of the deploy job), `tools/test/worker-dispatch.test.mjs`. On `/eu`: «Novo» = after the last
email's day; `?parar=1` (the email's «Deixar de receber») asks once at the top; `#gerir`. Choices made:
- **The private link is an HMAC** of the subscriber's id and a link number with the Worker secret `TOKEN_SECRET` (was: 32 random
  bytes). The database still keeps only its SHA-256 (a copy of the database opens nothing), but the daily send can put each link in
  the email, which a random token kept only as a hash cannot. «Gerar novo link» raises the number (`token_gen`): every older link,
  in every old email, stops. «Enviar o link outra vez» sends the same link: nobody can lock anyone out, so `next_token_hash` is gone.
  0001 was rewritten in place (never applied anywhere).
- **No Queue**: batches of 10 with a cursor, looped by `tools/dispatch.mjs` (up to 200 batches = 2,000 subscribers a run); the cron
  does 4 batches (40). At volume, a Cloudflare Queue replaces the loop (plan §6), changing `dispatch.mjs` only.
- **Which days an email reports**: daily = the day files after `last_sent_day` (at most the last 7); weekly = Mondays, the last 7;
  never sent = the day files written after the confirmation. Companies and bodies: contracts published after the last email's day.
  Something added to a day's file after that day's email (a second data run) waits for nothing: it is not sent.
- **Idempotency**: `delivery` claimed (`sending`) before the send; `failed` can be claimed again by the next run or the cron; a row
  stuck in `sending` is never resent (at most one email, at worst none). Rows older than 12 months are deleted by the first batch.
- **Bounces**: hard bounce (or no type given) and complaints → `bounced`; a `Transient` bounce changes nothing.

Before it goes live (owner), on top of F3's list: the Worker secrets `TOKEN_SECRET` (32+ random bytes; changing it later kills every
link), `DISPATCH_SECRET` (also as a GitHub repo secret, for `tools/dispatch.mjs`) and `RESEND_WEBHOOK_SECRET` (from the webhook made
in Resend for `https://relator.pt/api/email-events`, events `email.bounced` and `email.complained`); open and click tracking off for
`avisos.relator.pt` in Resend.

**F6 done, not committed** (24-12-2026): the privacy page's section «Avisos por email» (what is stored and for how long, the
political box, the hashed link, no tracking, Turnstile, unsubscribe and «Apagar tudo», consent as the basis; Resend and D1 under
«Quem trata os dados»; the 30 days of backups; the CNPD) and the form's line under it; `arquitetura.md` §4, §7 and §9,
`funcionalidades.md` E2, the `worker/lib.mjs` header; the risk page [`../avisos-riscos.md`](../avisos-riscos.md) (in the docs
map). Its §5 holds six open points for the owner before go-live: unsubscribed and bounced rows are kept with their list (decided and built
28-12-2026: deleted 12 months after the emails stop, `stopped_at`), Resend's DPA and transfer clauses, D1 had the Western Europe hint and not the EU jurisdiction (done 28-12-2026: recreated in the EU)
(a new empty database with `--jurisdiction eu` would be stronger), the backup days, the deploy token can read the database.

**QA pass** (24-12-2026, after F6): a pending request can no longer be «stopped» into a row that never expires; kinds named like `__proto__` are dropped, not a 503 (Worker and browser); an impossible dispatch day is a 400; the webhook signature is compared in constant time; the link email and `/confirmar` no longer speak of an «old link»; the «Gerir» message sits under its buttons. 798 tests; both end-to-end runs pass on phone and PC.

**Go-live, 28-12-2026** (the runbook [`../avisos-operacao.md`](../avisos-operacao.md) keeps the full list): the owner gave the deploy
token D1 Edit and set Resend (tracking off, webhook); Claude recreated the database in the EU jurisdiction (id
`3093e159-8bb3-41c7-96bd-f0597eefa4ac`), built the 12-month cleanup, set the five Worker secrets and the GitHub `DISPATCH_SECRET`.
Left: Resend's DPA, the commit and the merge to `release`, F7.

F0 in Cloudflare done: D1 `relator-avisos` (first id `c79c307b-…`, Western Europe hint, empty; replaced 28-12-2026, above);
Turnstile widget `relator-avisos` for relator.pt, Managed, site key `0x4AAAAAAG-ddvMlvpt-UUTm` (the secret is in the
owner's user environment variable `RELATOR_TURNSTILE_SECRET`); DMARC `_dmarc.relator.pt` = `v=DMARC1; p=none`.
API token for this work: user environment variable `CLOUDFLARE_RELATOR_FULLPERMISSON` (spelled so). Resend
account made, domain `avisos.relator.pt` verified in the EU region (eu-west-1); its records (`send.avisos`,
`rsend.avisos` CNAMEs, `resend._domainkey.avisos` TXT) added by Resend's Cloudflare connection. Resend API key
(Sending access) saved as user environment variable `RESEND_API_KEY`. **F0 is done.** Worker secrets wait for F3
(adding one publishes the live Worker).

## 0. Decisions already taken (owner, 23-12-2026)

| # | Decision |
|---|---|
| D1 | **No registration.** The email address is the only thing asked. No password, no account, no "secret word" |
| D2 | **The private link is the identity.** Every email carries `relator.pt/eu/<token>`; whoever has the link has the page. Lost it → type the email, the link is sent again |
| D3 | **People follow what they want: parties included**, stored on the server. This drops the rule in `arquitetura.md` §9 ("no server-side party or deputy follows"). The law (GDPR art. 9) allows it with **explicit consent**: a separate checkbox, logged (§7) |
| D4 | **Two pieces, one feed:** the personal page is always current (built when opened, from the day's data); the email is a short alert «Há novidades no teu feed» with 3–5 lines and a button to the page. Sent only when something changed |
| D5 | **Facts only, generated.** Every line of the email and the page comes from official data, with its link. No opinion, no news, no rumour, no AI headline. Facts can be sharp («O teu partido votou contra a lei que segues»); they are never invented |
| D6 | **Email first, RSS later and optional** (for journalists). WhatsApp and SMS: no (cost, Meta approval); maybe on the paid side one day |

## 1. What the reader sees

1. On a party, law, theme or company page: **«Seguir»** (as today for companies). It works at once, in this
   browser, with no email (as `/seguir` does today).
2. On `/seguir`: **«Receber as novidades por email»** → email field, «Todos os dias (só quando há novidades)» /
   «Uma vez por semana», the consent wording, and a second checkbox only if a party or deputy is in the list
   (§7). A Turnstile check, no cookies.
3. An email arrives: «Confirma o teu email» with one button. Until it is pressed nothing is sent.
4. The button opens `/confirmar?t=…`, which asks for one more tap («Confirmar») — email scanners open links on
   their own, so a link alone must never confirm. Confirmed: the browser keeps the token, and the page says
   «Pronto. Guarda este link: é a tua página» with the link and a copy button.
5. From then on, every «Seguir» tap on this device also updates the server list. On another device the link
   opens the same page.
6. On a day with news, the alert:

> **Relator · 3 novidades no teu feed**
>
> **PS** (partido que segues) votou em 4 leis esta semana: 3 a favor, 1 contra.
> **Lei das rendas** (lei que segues) foi aprovada na votação final global · etapa 6 de 7.
> **Habitação** (tema que segues) tem 2 iniciativas novas.
>
> **[ Ver a tua página → ]**
>
> Gerir · Deixar de receber

   Subject: the strongest fact plus a count, e.g. «Lei das rendas aprovada · e mais 2 novidades».

7. `/eu/<token>`: the `/seguir` digest for the whole list (parties, laws, themes, companies), "novo desde o
   último email" marked, plus «Gerir» (add, remove, frequency) and «Apagar tudo» (deletes the subscriber, the
   follows and the deliveries at once).

## 2. What exists and is reused

| Exists | Where | Reused for |
|---|---|---|
| Company/body follows in the browser, "novo" since the last visit | `core/reader/follow.service.ts`, `features/follow/` (`/seguir`) | Becomes the list of every kind; `/eu/<token>` is the same screen with the list from the server |
| Every initiative's route, phase by phase with dates and votes | `data/percurso.json` (E2.0) | Law events: new phase, stage change, vote result |
| Every vote with each group's position | `data/votes.json` | Party events: how the party voted on the period's laws |
| Themes and sub-themes on every screen | `core/site/themes.ts` (`THEMES`, `THEME_SUBS`) | Theme events: new initiatives and votes in the theme |
| Each entity's contracts with `published` date | `derived/entidades/…` via `DerivedService.entity$` | Company events (weekly, like today) |
| Daily data run, data committed to git on `release` | `.github/workflows/deploy-prod.yml`, `tools/run.mjs` | Where the events are computed and the sending is triggered |
| A Worker on `/api/*`, POST only, nothing stored but Analytics Engine counts | `worker/lib.mjs` | Gets the new endpoints and the D1 binding |
| Privacy page | `features/privacy/privacy.component.ts` | Must say what is now stored (§7) |

## 3. Architecture

```
Daily data run (GitHub Action, 08:17 UTC, deploy-prod.yml)
  ├─ npm run data            (as today)
  ├─ NEW tools/events.mjs    previous data (git HEAD) × today's data → data/events/<day>.json
  │                          (committed with the data; no personal data in it)
  ├─ deploy                  (as today)
  └─ NEW last step: POST /api/dispatch  (header with DISPATCH_SECRET)

Worker (worker/lib.mjs)
  ├─ /api/subscribe  /api/confirm  /api/eu  /api/follow  /api/unsubscribe  /api/delete  /api/resend-link
  ├─ /api/dispatch   events of the day × follows in D1 → one digest per subscriber → send
  ├─ /api/email-events   the provider's webhook: hard bounce / complaint → stop that address
  ├─ D1 (binding DB)     subscriber, follow, consent_log, delivery (§5)
  └─ Cron Trigger 14:00 UTC: fallback dispatch (sends only to whoever has no delivery for the day)

Angular
  ├─ «Seguir» on party, initiative, theme (new) and entity (exists) pages → FollowService (all kinds)
  ├─ /seguir     the digest from localStorage + «Receber por email»
  ├─ /confirmar  one button → /api/confirm
  └─ /eu/:token  the same digest, the list from /api/eu; no prerender; <meta name="referrer" content="no-referrer">
```

Rules for the architecture:

- **The server only knows the list.** `/api/eu` returns the follows and the subscriber's settings; the page
  draws everything from the public data files, like `/seguir`. No page content is rendered server-side.
- **Events are public data.** `data/events/<day>.json` says what changed in the official data that day,
  for everyone; it holds no person. The personal page and the email only filter it.
- **"Novo" = the day Relator first saw it**, not the official date (official dates are often days behind:
  a phase dated Monday can appear on Thursday). Companies keep the rule `/seguir` already uses
  (`published` after the last email).
- **Every send is idempotent:** `delivery (subscriber_id, day)` is unique. The dispatch can run twice, the
  fallback cron can run after it: nobody gets two emails on one day.
- **All endpoints stay POST**, as the Worker's rule today (one-click unsubscribe is a POST by its standard,
  RFC 8058). The only GET is the Angular page itself.
- The token: 32 random bytes, base64url; the database keeps **only its SHA-256**. A leak of the database does
  not open anyone's page.

## 4. Events (`tools/events.mjs`)

One file per day with changes, `web/public/data/events/<day>.json`, plus `events/index.json` (the last 90 days).

| Kind | From | Event text (generated, pt-PT) | Who gets it |
|---|---|---|---|
| `fase` | `percurso.json`: a phase not in yesterday's copy | «Lei das rendas: votação final global, aprovada · etapa 6 de 7» | followers of the initiative |
| `fim` | route ended (published in DR, rejected, withdrawn) | «Lei das rendas publicada no Diário da República» | followers of the initiative |
| `voto` | `votes.json`: a new vote | per party: «PS votou contra: Lei X» | followers of the party; of the initiative; of its theme |
| `nova` | `percurso.json`: a new initiative | «Nova iniciativa do PS: …» | followers of its author party; of its theme |
| `contrato` | entity files, weekly | «3 contratos novos: 1,2 M€» | followers of the entity |

- One function writes every event's text, the same for the email, the page and (later) RSS. Each event keeps
  its official link (`src`) and the Relator link.
- **A burst becomes a count:** a party with 30 votes in a day is one line «PS votou em 30 leis: 22 a favor,
  6 contra, 2 abstenções», never 30 lines. Each email has at most 5 lines and «e mais N na tua página».
- Tests in `tools/test/`: a fixed yesterday/today pair → the exact events; no event when only `generatedAt`
  changed; a renamed phase → `unreadable`, no event (E2.0 rule).
- Useful before any email exists: `/seguir` can mark "novo" for laws and parties from the events.

## 5. Data model (Cloudflare D1)

| Table | Columns | Notes |
|---|---|---|
| `subscriber` | id, email, status (`pending`, `active`, `bounced`, `unsubscribed`), frequency (`daily`, `weekly`), token_hash, created_at, confirmed_at, last_sent_day, stopped_at | Unique email. `pending` rows deleted after 48 h; `unsubscribed` and `bounced` rows 12 months after `stopped_at` |
| `follow` | subscriber_id, kind (`partido`, `deputado`, `iniciativa`, `tema`, `entidade`), ref, created_at | PK (subscriber_id, kind, ref). Max 200 per subscriber |
| `consent_log` | subscriber_id, at, action (`subscribe`, `confirm`, `political_consent`, `change`, `unsubscribe`), wording_version | The proof of consent. Kept after unsubscribe as the law requires; deleted with «Apagar tudo» except an unsubscribe line with the email's hash |
| `delivery` | subscriber_id, day, status, provider_id, error | PK (subscriber_id, day). Kept 12 months |

Migrations in `worker/migrations/`, applied by the deploy workflow (`wrangler d1 migrations apply`).

## 6. Sending

| Choice | Why |
|---|---|
| **Provider**: **Resend, EU region** (one HTTP call from the Worker), chosen 23-12-2026 because Cloudflare Email Service was still in public beta. The sending is one small function, so a switch later (Cloudflare when generally available, Amazon SES Frankfurt at volume) changes one file | – |
| **Domain**: `avisos.relator.pt`, sender «Relator <avisos@relator.pt>» | A bad day never hurts the main domain's reputation |
| **DNS**: SPF, DKIM, DMARC (start `p=none` with reports, then `quarantine`) | Gmail and Yahoo refuse bulk mail without them |
| **Headers**: `List-Unsubscribe: <https://relator.pt/api/unsubscribe?t=…>` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click` | The mail apps' own «Cancelar subscrição» button; required by Gmail/Yahoo |
| **No tracking**: open and click tracking off at the provider, no pixel, no link wrapping, no `utm_` | Same promise as the site: nothing links two visits |
| **Format**: HTML + plain text part, no images, system fonts, works in dark mode | Light, readable, nothing to block |
| **Daily**: sent only if the subscriber has at least one event since `last_sent_day`. **Weekly**: Mondays, the week's events | D4: never an empty email |
| **Volume**: the dispatch hands the work to a Cloudflare Queue (one message per subscriber, retries); if Queues are not on the account's plan, batches of 50 per call and the 14:00 cron picks up the rest (idempotency makes this safe) | |
| **Bounces**: the provider's webhook (signature checked) → `bounced` after a hard bounce or a complaint; nothing more is sent there | |

## 7. Privacy and consent

- **Subscribe checkbox** (always): «Quero receber por email as novidades do que sigo. Posso deixar de receber
  num clique.» Version stored in `consent_log`.
- **Political checkbox** (only when the list has a party or a deputy; D3): «Aceito que o Relator guarde os
  partidos e deputados que sigo, para me enviar as novidades.» Separate, unticked, required only for those
  follows: without it the party stays in this browser and the rest is sent. Logged as `political_consent`.
- **Abuse**: Turnstile on subscribe and resend-link; at most 3 confirmation emails per address per day (D1
  count); a Cloudflare rate-limit rule on `/api/subscribe` (the Worker keeps no counters). «Enviar o link outra
  vez» always answers «Se o email estiver registado, enviámos o link», whether it is or not.
- **Privacy page** (`privacy.component.ts`), new section «Avisos por email»: what is stored (email, the list,
  frequency, consent dates, sending log 12 months), the provider as processor (with its DPA), the EU region, how
  to delete (one button on the personal page), the CNPD as the authority. The current sentences "nunca é
  enviada" (the follow list) must change to say: only in the browser **unless** you ask for email.
- **Docs to change in F6**: `worker/lib.mjs` header ("the only server code… no database"), `arquitetura.md`
  §4 ("Public follows") and §9 ("no server-side party or deputy follows"), `funcionalidades.md` E2.
- A short risk assessment (DPIA-style, one page in `docs/`) because party follows are special data: what is
  stored, who can read it, what a leak would expose, what limits it (hashed tokens, no names, delete button).

## 8. Phases

| Phase | What | Files | Done when | Effort |
|---|---|---|---|---|
| **F0** (owner) | Provider account in the EU region; DNS for `avisos.relator.pt`; D1 database created; secrets `DISPATCH_SECRET`, provider key, Turnstile keys in Cloudflare and GitHub | Cloudflare dashboard, DNS | A test email from the Worker lands in Gmail inbox, not spam (mail-tester ≥ 9/10) | owner, ~1 h + DNS wait |
| **F1** | `events.mjs` + tests + step in `deploy-prod.yml` | `tools/events.mjs`, `tools/test/events.test.mjs`, workflow | Three real days replayed give the right events; no personal data | 3–4 days |
| **F2** | «Seguir» for parties, initiatives and themes, in the browser; `/seguir` shows all kinds with "novo" from the events; «Seguir estes partidos» on the Vota tu results (Q5) | `follow.service.ts` (kinds; old saved lists keep working), party / initiative / theme pages, `features/follow/`, `features/vota-tu/` result screens | Works with no server, like today's company follows | 3 days |
| **F3** | D1 schema + Worker endpoints (subscribe, confirm, eu, follow, unsubscribe, delete, resend-link), Turnstile, consent log | `worker/lib.mjs` (or `worker/follow.mjs`), `worker/migrations/`, `wrangler.jsonc`, `tools/test/worker-follow.test.mjs` | Tests: double opt-in, scanner-safe confirm, token hash only, rate limit, delete removes everything | 3–4 days |
| **F4** | `/confirmar` and `/eu/:token` (the `/seguir` screen with the server list), device token sync on every «Seguir» | `features/follow/`, `app.routes.ts`, `prerender.mjs` (exclude) | Same list on two devices; no-referrer on the page | 2 days |
| **F5** | Digest builder (shared text from F1), templates, dispatch + queue + cron fallback, bounce webhook | `worker/`, `wrangler.jsonc` (cron, queue) | Dispatch twice → one email; burst of 30 votes → one line; empty day → no email | 3 days |
| **F6** | Privacy page, docs (§7), the risk page | `privacy.component.ts`, `docs/` | Text matches what the code does | 1 day |
| **F7** | Launch to the owner only, then a soft open: a week of real emails to the owner, then the panel (Mika, Jimmy, Jessica, Magdalena, Pedro) read one email each and their `/eu` page | – | Every tester understands the email in 10 s and finds the delete button | 1–2 days |
| **F8** (optional) | RSS/Atom from the same events: `/feed?…` built by the Worker, nothing stored; «Seguir por RSS» on `/seguir` for journalists | `worker/`, `wrangler.jsonc` (`/feed*` in `run_worker_first`) | Feedly and Inoreader read it | 2 days |

**Total: about 3 weeks of work for F1–F7.** F1 and F2 are useful on their own (follow laws and parties in the
browser) and can ship before any email exists.

## 9. Questions answered by the owner (23-12-2026)

| # | Question | Decision |
|---|---|---|
| Q1 | Default frequency? | **«Todos os dias, só quando há novidades»** by default; «Uma vez por semana» (Mondays) as the other choice |
| Q2 | Deputies too, or parties only at first? | **Parties first.** Deputies later in the same model (one more `kind`); the schema already allows `deputado` |
| Q3 | Which provider? | **Resend, EU region** (done in F0) |
| Q4 | Sender name and address | **«Relator <avisos@relator.pt>»** |
| Q5 | Should the Vota tu result offer «Seguir estes partidos»? | **Yes.** One button on every game's result, follows the closest parties shown (top 3) in the browser list only; email stays a separate choice on `/seguir`. Build it in F2 |

## 10. Risks

| Risk | What limits it |
|---|---|
| Emails land in spam | Subdomain, SPF/DKIM/DMARC, no tracking, only-when-news, one-click unsubscribe, bounces honoured |
| Someone signs up other people's emails | Double opt-in, Turnstile, 3 confirmations a day per address, nothing sent before confirm |
| A forwarded email opens the personal page to someone else | Said on the page («quem tiver este link vê a tua página»); «Gerar novo link» invalidates the old token |
| A leak shows emails with parties | Tokens hashed, nothing else stored about the person, delete button, the risk page (§7) |
| The daily run fails or is late (GitHub delays) | No events = no email; the 14:00 cron sends whatever is ready; nothing is sent twice |
| Parliament renames a phase | E2.0's `unreadable` flag: no event, the job report says so |

## 11. Ready prompt

*Read `c:/repos/relator/docs/ToDo/plano-seguir-email.md` and build phase F1 (events), then F2. F0 is done and
§9 is decided. Stop after F2 and show the owner before F3 (F3 touches the live Worker).*
