# Relator.pt: launch checklist

Checklist to tick before going public. Sections 1–3 are must-haves; 4–6 can be partly done on launch day.

## 1. Core experience
- [ ] A first-time visitor understands what Relator is within 5 seconds of landing on the home page
- [ ] At least one "Vota tu" game works end to end on a phone: open → play → result → share
- [ ] Tested on a real iPhone (Safari) and a real Android phone (Chrome), not only desktop dev tools
- [ ] No dead ends: every button goes somewhere, no 404s, no endless spinners
- [ ] Unfinished features are hidden — no "coming soon" screens, no placeholder text
- [ ] The result screen is worth screenshotting and has a working share button (WhatsApp first)
- [ ] Pages load fast on mobile data (under ~3 s)

## 2. Content & fairness (biggest risk with political content)
- [ ] Every factual claim (party positions, numbers, quotes) has a source you can link to
- [ ] Sources are recent and match what each party says today
- [ ] Every statement's wording has been checked for loaded language
- [ ] Both left- and right-leaning testers (Jessica and Jimmy) rate it fair
- [ ] No party is favoured by order, colour, size or how much space it gets
- [ ] A short "Como funciona / metodologia" page explains how results are calculated
- [ ] Party names and logos are used neutrally, or not at all if the rights are unclear
- [ ] PT-PT spelling and vocabulary are consistent — no leftover PT-BR or English

## 3. Legal & privacy (RGPD)
- [ ] Decided whether answers are stored at all — political opinions are special-category data, so store only what's truly needed
- [ ] Any stored answers are anonymous, not tied to an email, account or IP
- [ ] A privacy page in plain PT-PT: what's collected, why, how long it's kept, who to contact
- [ ] Cookie consent if any non-essential cookies are used, or no such cookies at all
- [ ] Contact details / imprint saying who runs the site
- [ ] Checked Lei 10/2000 and the ERC rules on *sondagens* if aggregated results are published ("X% of players voted…") or the launch is near an election. Game results can look like a poll: label them clearly as non-scientific, or don't publish aggregates at all

## 4. Technical
- [ ] HTTPS works on the real domain, with and without www
- [ ] No API keys or secrets in the front-end bundle or the repo
- [ ] Error tracking in place, so you know when something breaks for a user
- [ ] Hosting can handle a spike if a post goes viral (static/CDN is ideal)
- [ ] Backups exist, if there's a database
- [ ] `robots.txt`, page titles, meta descriptions and an Open Graph image, so link previews look good on WhatsApp / X / Facebook
- [ ] Favicon and app name set

### Search engines (open since the SEO report of 2026-10-10)
- [ ] Google Search Console: add the *Domain* property `relator.pt` (verify by DNS TXT in Cloudflare), submit `https://relator.pt/sitemap.xml`, then *URL Inspection* on one deputy page
- [ ] Bing Webmaster Tools: *Import from Google Search Console* (DuckDuckGo, Ecosia and ChatGPT search use Bing's index)
- [ ] Cloudflare → Caching → Configuration → **Crawler Hints: On** (free; tells Bing and Yandex when pages change)
- [ ] Cloudflare → Workers → relator → Settings → Domains: **turn off the production `workers.dev` URL** (keep Preview URLs: TEST needs them)
- [ ] **Decide:** allow or block AI crawlers (Cloudflare → Security → Bots, "Block AI bots" / "Manage robots.txt"). Blocked, the prerender helps search engines but not AI assistants; `robots.txt` allows everyone
- [ ] **Decide:** page title order. Today `Relator.pt · André Ventura`; `André Ventura · Relator.pt` puts the searched word first (one line in `core/site/page-title.ts` plus the `title:` lines in `app.routes.ts`). Recommended
- [ ] **Decide:** one description per list page (/partidos, /deputados, /votacoes, /iniciativas); today they share the site description
- [ ] Check by hand that Cloudflare compresses the data files: `curl -sI -H "Accept-Encoding: br, gzip" https://relator.pt/data/votes.json` must show a `content-encoding` (audit P5)
- [ ] Later, only if Search Console shows poor mobile LCP: split `deputados/shared.json` (now 2.6 MB: the deputy page no longer loads `votes.json` or `activity.json`, WP3) per deputy. Measured: a per-deputy split is 43.7 MB over 230 files (group co-signing repeats rows), so slim, do not split (also audit item M16/B16 in `auditoria.md`)

## 5. Learning from launch
- [ ] Privacy-friendly, cookie-free analytics installed (e.g. Plausible or Umami)
- [x] Tracking: games started, games finished, where people drop off, shares (drop-off = start minus finish, last `step:` seen)
- [ ] An easy way for players to give feedback (a link or a short form)
- [ ] "Success" for the first 2 weeks written down, e.g. "100 finished games, 10% share"

## 6. Launch
- [ ] Soft launch to friends and family first; fix whatever they hit
- [ ] Then share in 2–3 Portuguese communities (subreddits, groups)
- [ ] A short launch message written and ready to paste
- [ ] No new features for 2 weeks after launch — only bug fixes, and watch the numbers
