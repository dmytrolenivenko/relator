-- worker/migrations/0001_avisos.sql: the email alerts of «Seguir» (docs/ToDo/plano-seguir-email.md §5), D1 database relator-avisos.
-- Applied by .github/workflows/deploy-prod.yml (`wrangler d1 migrations apply relator-avisos --remote`), before the deploy.
-- What a row may hold: an email, what it follows (codes and ids, never a name), the dates of consent and of sending. Nothing else
-- about the person: no IP, no user agent, no name. Tokens are kept only as their SHA-256 (a copy of this database opens no one's page).
-- delivery.status: sending (claimed, the email on its way), sent, failed (the fallback run may try again), bounced (the provider said so).

CREATE TABLE subscriber (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,   -- never given twice: the id makes the private link, so a deleted row's
                                                       -- old link must never open the next row (plain INTEGER PRIMARY KEY reuses the top id)
  email           TEXT    NOT NULL UNIQUE,              -- lower case, trimmed
  status          TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'bounced', 'unsubscribed')),
  frequency       TEXT    NOT NULL DEFAULT 'daily'   CHECK (frequency IN ('daily', 'weekly')),
  token_hash      TEXT    NOT NULL UNIQUE,              -- SHA-256 (hex) of the private link's token (the token: HMAC of id + token_gen, follow.mjs)
  token_gen       INTEGER NOT NULL DEFAULT 0,           -- the link number: «Gerar novo link» raises it, every older link stops
  political       INTEGER NOT NULL DEFAULT 0,           -- 1 = the separate consent for parties and deputies was given (plan §7)
  created_at      TEXT    NOT NULL,
  confirmed_at    TEXT,
  last_sent_day   TEXT,                                 -- YYYY-MM-DD of the last alert (F5)
  link_day        TEXT,                                 -- the day of the last confirmation or link email
  link_n          INTEGER NOT NULL DEFAULT 0,           -- how many went out that day (at most 3, plan §7)
  stopped_at      TEXT                                  -- when the emails stopped (unsubscribed, bounced); 12 months later the row goes
);
CREATE INDEX subscriber_pending ON subscriber (status, created_at);

CREATE TABLE follow (
  subscriber_id INTEGER NOT NULL REFERENCES subscriber (id) ON DELETE CASCADE,
  kind          TEXT    NOT NULL CHECK (kind IN ('partido', 'deputado', 'iniciativa', 'tema', 'entidade')),
  ref           TEXT    NOT NULL,
  created_at    TEXT    NOT NULL,
  PRIMARY KEY (subscriber_id, kind, ref)
);

-- The proof of consent. «Apagar tudo» deletes a subscriber's lines and leaves one 'delete' line holding only the email's SHA-256.
CREATE TABLE consent_log (
  id              INTEGER PRIMARY KEY,
  subscriber_id   INTEGER REFERENCES subscriber (id) ON DELETE SET NULL,
  email_hash      TEXT,
  at              TEXT    NOT NULL,
  action          TEXT    NOT NULL CHECK (action IN ('subscribe', 'confirm', 'political_consent', 'political_withdraw', 'change', 'unsubscribe', 'delete')),
  wording_version TEXT    NOT NULL
);
CREATE INDEX consent_log_subscriber ON consent_log (subscriber_id);

-- One alert per subscriber per day, whatever runs it (dispatch, the fallback cron, a retry). Kept 12 months (F5).
CREATE TABLE delivery (
  subscriber_id INTEGER NOT NULL REFERENCES subscriber (id) ON DELETE CASCADE,
  day           TEXT    NOT NULL,
  status        TEXT    NOT NULL,
  provider_id   TEXT,
  error         TEXT,
  PRIMARY KEY (subscriber_id, day)
);
