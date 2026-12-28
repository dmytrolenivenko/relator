# Avisos por email: risk assessment (DPIA-style)

Written 24-12-2026 with phase F6 of [`ToDo/plano-seguir-email.md`](ToDo/plano-seguir-email.md), before anything is live. One page,
because the alerts may hold **party follows, which reveal a political opinion** (GDPR art. 9). Keep it in step with the code:
`worker/follow.mjs`, `dispatch.mjs`, `webhook.mjs`, `mail.mjs`, `worker/migrations/` and the privacy page
(`web/src/app/features/privacy/privacy.component.ts`, «Avisos por email»). Review it when the consent wording changes, when deputies
become followable, when the provider changes, or once a year.

## 1. What is done, and on what basis

A reader who asks for it gets a short email on the days something they follow changed, and a private page `relator.pt/eu/<token>`
that shows their list. There is no account and no password.

| Processing | Legal basis | Proof |
|---|---|---|
| Email, list of laws, themes and companies, frequency | Consent, art. 6(1)(a): the unticked box «Quero receber por email…» and a confirmation tap | `consent_log`: `subscribe`, `confirm`, wording version |
| Parties (deputies later) | **Explicit consent**, art. 9(2)(a): a second, separate, unticked box, shown only when a party is followed (owner's decision, 23-12-2026) | `consent_log`: `political_consent` / `political_withdraw` |

Without the second box the parties stay in the browser and the rest is still sent. Withdrawing it deletes every party and deputy
follow in the same request.

## 2. What is stored

All of it is in the Cloudflare D1 database `relator-avisos`, created 28-12-2026 with the EU jurisdiction: stored and processed only in
the EU. Where each piece lives and every secret: [`avisos-operacao.md`](avisos-operacao.md).

| Data | Why | How long |
|---|---|---|
| `subscriber.email` | To send | Until «Apagar tudo», or 12 months after the emails stop (unsubscribed or bounced: `stopped_at`; deleted by the first dispatch batch of each day, as «Apagar tudo» does); a pending row is deleted after 48 h |
| `follow` (kind + code: party acronym, initiative number, theme key, NIF) | To pick the news | Until removed, or «Apagar tudo»; parties until the consent is withdrawn |
| `frequency`, `status`, `created_at`, `confirmed_at`, `last_sent_day`, `link_day`, `link_n`, `stopped_at` | To send at the right time, at most 3 link emails a day | Same as the row |
| `token_hash` (SHA-256 of the link), `token_gen` | To open the private page | Same as the row |
| `consent_log` (action, time, wording version) | Proof of consent | As long as the row; after «Apagar tudo» one `delete` line with the email's SHA-256 and the day, kept |
| `delivery` (day, status, Resend's id, error) | One email a day, retries, bounces | 12 months (deleted by the first dispatch batch of each day) |

Nothing else: no name, no IP, no user agent, no cookie, no open or click data. Turnstile is checked without the IP. The browser keeps
the list (`relator.follow.v2`) and, once linked, the private link (`relator.avisos.v1`). Pages `/eu/*` and `/confirmar` send no
referrer, are not indexed and are not counted by the analytics.

## 3. Who can read it

| Who | What | How |
|---|---|---|
| The reader | Their own email (masked), list and choices | The private link |
| The owner | Everything in D1 | The Cloudflare account; any API token with D1 rights (the deploy token `CLOUDFLARE_API_TOKEN` needs `D1: Edit` for the migrations, so it can read the database too) |
| Cloudflare (processor, DPA) | Everything in D1, and IPs as the CDN and Turnstile | Its infrastructure; D1 Time Travel keeps restore points up to 30 days |
| Resend, Inc. (processor, DPA; EU region, Ireland) | Each email address and the text of each email, including the private link | Its sending logs |
| GitHub Actions | Nothing stored; `DISPATCH_SECRET` can only start the day's send | Repo secret |

## 4. What a leak would expose, and what limits it

| Scenario | What it exposes | What limits it |
|---|---|---|
| A copy of the database | Emails with what each follows, parties for those who gave the second consent | Links are stored only as hashes: the copy opens no page. No names, no IPs. Parties only with explicit consent. The fewer rows the better: pending rows die in 48 h, «Apagar tudo» is one button |
| The database **and** `TOKEN_SECRET` | Every private page could be opened, and changed or deleted | The secret lives only in the Worker's secrets; rotating it kills every link (then everyone needs «Enviar o link outra vez») |
| A forwarded email or a shared link | That one reader's page | Said on the page; «Gerar novo link» stops every older link, also in old emails; no-referrer, noindex |
| The reader's mailbox | Their alerts and their link | Outside our reach; the same button |
| A stranger types someone's email | A confirmation email to that person, nothing more | Double opt-in, Turnstile, 3 emails a day per address, the same answer whether the address exists or not; a confirmed address only gets its own link again |
| Resend is breached | Addresses and alert texts | EU region, no tracking, short emails with codes turned into public facts; the provider is one file (`mail.mjs`) if it must change |

The consent lines of deleted readers hold an email's SHA-256: pseudonymous, not anonymous (a known address can be hashed and
compared). They exist only to show a request was honoured.

## 5. Open points for the owner (before it goes live)

1. ~~**Unsubscribed and bounced rows are kept**~~ Decided 28-12-2026 and built: they are kept 12 months after the emails stop, so
   «Voltar a receber» works, then deleted as «Apagar tudo» does (at most 50 a day, in the first dispatch batch).
2. **Resend's DPA and transfers**: Resend, Inc. is a US company; check that its DPA carries the standard contractual clauses (or the
   EU–US Data Privacy Framework) and say so on the privacy page if needed.
3. ~~**D1 location**~~ Done 28-12-2026: the empty database with the Western Europe hint was deleted and `relator-avisos` created
   again with `--jurisdiction eu` (a promise, not a hint).
4. **Backups**: D1 Time Travel keeps up to 30 days on the paid plan (7 on the free one). The privacy page says «até 30 dias».
5. **The deploy token** can read the database (§3, the owner's row). Keep it in GitHub's secrets only, or give the migration step its own
   token.
6. Prior consultation with the CNPD is not needed if the limits above hold (art. 36: only when a high risk remains). Record of
   processing (art. 30): this page and the privacy page serve as one.
