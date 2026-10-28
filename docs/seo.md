# SEO report — 2026-10-10

How Relator.pt can be found on Google, Bing and the rest. The scope is the working tree on master,
not yet committed. The constraint was the 2026-10-08 decision: no SSR, no prerender and no per-page
HTML. **Reversed in part on 28 Oct 2026 (section 6):** the build now writes each public page as its own HTML
file, still with no server. Sections 1–5 are the state of 10 Oct and still hold.

**Bottom line:** Google runs JavaScript, so it can index every page. It was missing the basics: no
sitemap, no robots.txt, and no canonical URL while every internal link adds `?voltar=…`. Those basics
are now **done**. What is left is mostly clicks in Google, Bing and Cloudflare (section 2) plus a few
choices for you (section 3).

---

## 1. Done (in the working tree, no action needed beyond commit)

| What | Where | Why |
|---|---|---|
| **Canonical URL per page** (and `og:url`), path only | `core/page-title.ts` `canonicalUrls()`, called in `app.component.ts` | Every internal link adds `?voltar=…`, and the lists put their filters in the URL. Without a canonical, Google sees thousands of duplicates of the same page. The workers.dev address also points to relator.pt now. |
| **`noindex` on "não encontrado" pages** | `noIndex()`: not-found page, plus party / deputy / vote / initiative with an unknown id | The SPA answers 200 for every address (Workers SPA fallback). Without this, a dead link becomes an indexed "Página não encontrada" (a soft 404). |
| **robots.txt** (allows everything, points to the sitemap) | `web/public/robots.txt` | It did not exist. `/data/*.json` stays allowed on purpose: Google needs those files to render the pages. |
| **sitemap.xml**, generated at build time from the data being deployed | `tools/sitemap.mjs`, run by `web/package.json` "build" after `ng build` | 3,747 pages today: 7 sections, 24 parties, 230 deputies, 1,171 votes and 2,315 initiatives. It has no download and no extra CI step. It fails the build if a data file changes shape. |
| **Descriptions for party and deputy pages** | `party.component.ts`, `deputy.component.ts` | These are the pages people search for by name. Vote and initiative pages already had descriptions. The wording only describes the page; change it if you like. |
| **WebSite structured data** (JSON-LD) | `web/src/index.html` | Google uses it to show "Relator.pt" as the site name in results. It is static, with no data in it. |

The test site stays out of search: deploy-master already sends `X-Robots-Tag: noindex`.

## 2. To do by you (clicks, about 30 minutes in total)

1. **Commit `web/public/og.png`** with the rest. It is untracked today, and every share preview points to it.
2. **Google Search Console**: add the *Domain* property `relator.pt`. Verify it with the DNS TXT record in Cloudflare, which Search Console can add for you. Then *Sitemaps* → submit `https://relator.pt/sitemap.xml`. Once it has crawled, use *URL Inspection* on one deputy page to confirm Google sees the rendered content.
3. **Bing Webmaster Tools**: *Import from Google Search Console* (one click). DuckDuckGo, Ecosia and ChatGPT search use Bing's index, so this one counts.
4. **Cloudflare → Caching → Configuration → Crawler Hints: On.** It is free. It tells Bing and Yandex (IndexNow) when pages change, which suits a site that changes daily.
5. **Cloudflare → Workers → relator → Settings → Domains: turn off the production `workers.dev` URL.** It is a duplicate of relator.pt. Keep Preview URLs on, because TEST needs them. The canonical already covers this, but off is cleaner.
6. **Cloudflare → Security → Bots: check "Block AI bots" / "Manage robots.txt"** (see 3c).

## 3. Your decisions (I did not touch these)

a. **Title order.** Today it is `Relator.pt · André Ventura`. Search engines and tabs cut from the right, so
   `André Ventura · Relator.pt` puts the searched word first. It is a one-line change in `page-title.ts`
   plus the `title:` lines in `app.routes.ts`. **Recommended.**

b. **Descriptions for the list pages** (/partidos, /deputados, /votacoes, /iniciativas). Today they all
   share the site description. Google writes its own snippet when that happens, which is fine. A
   one-line description per route would be better, but it is wording, so it is your call.

c. **AI crawlers (GPTBot, ClaudeBot, PerplexityBot…).** Cloudflare may block them by default on new
   zones. For a transparency site, being quoted by AI answers is reach. Allow them or block them, your
   call. These crawlers do not run JavaScript: until 28 Oct 2026 they saw only the generic home page text;
   with the prerender (section 6) they read each page, and `/llms.txt` is a short guide for them.

d. **Deputy page weight.** `/deputado/:id` loads `deputados/shared.json`, which is 3.5 MB (≈580 KB gzipped).
   It is slow on a phone, and Core Web Vitals (LCP) is a ranking signal. Splitting it per deputy is a
   pipeline change. **Later, only if Search Console shows poor mobile LCP.** The other pages are fine:
   the first JS load is about 105 KB transferred, and the home page uses the 48 KB `summary.json`.

## 4. Not worth doing now

- Name slugs in URLs (`/deputado/andre-ventura`): a small gain, and names change while ids don't.
- BreadcrumbList, Person and Dataset structured data: little gain for this kind of site, and more to keep 100% true.
- hreflang: there is one language.
- Per-page share images (one picture per page): still one static `og.png`. Per-page share **titles and descriptions** now work, from the prerender (section 6).

## 5. How to check it is working (after go-live)

- `curl -s https://relator.pt/robots.txt` and `https://relator.pt/sitemap.xml` both answer 200.
- Search Console → *Pages* after 1–2 weeks: indexed count should approach about 3,700. "Duplicate without
  user-selected canonical" should stay near 0, which is what the canonical is for.
- `site:relator.pt` on Google: the titles and descriptions look right.

---

## 6. Prerender (28 Oct 2026)

**Decision (user, 28 Oct 2026):** reverse the 8 Oct "no per-page HTML" rule for what a crawler needs. Not SSR: no server, no
change to the app. `tools/prerender.mjs` runs after `ng build` and `sitemap.mjs` (`web/package.json` "build", so
`deploy-prod.yml` and `deploy-master.yml` both run it) and writes each public page as `<path>.html` next to the app.

| What | How |
|---|---|
| Pages written | 24 parties, 230 deputies, every vote (1,235) and initiative (2,354), the 20 sections, and the 10,000 biggest companies and bodies (by the largest of their euros as buyer, supplier or in EU funds): 13,864 pages |
| What a crawler reads | The page's own title, description, canonical address and share tags, plus its main facts inside `<vp-root>` (a vote: the official line and each party's position; a company: its contracts and funds for 2025–2026; a party: seats, leader, deputies). Facts only, from the same data, with the official link |
| What a browser sees | The same text for a moment; Angular clears `<vp-root>` when it starts and the page works as before (checked in headless Chrome) |
| One source for the words | `web/src/app/core/seo-text.ts` (no imports) holds the descriptions; the page components and the prerender both use it, so a crawler and a browser read the same thing |
| Serving | Cloudflare serves `partido/psd.html` at `/partido/psd` with no redirect (checked with `wrangler dev`: 200 on every kind of page). Any address with no file (the other ~50,000 companies, `/seguir`…) still gets the app's `index.html`, as before |
| The home | `index.html` is also the fallback for every address with no page, so it carries the generic site text and **no canonical tag** (the app sets one per route) |
| Limit | Cloudflare takes 20,000 files per version on the Free plan, 100,000 on Paid. The site is ~15,300 files; the build **fails above 19,500** (`FILE_LIMIT`). On Paid, raise `ENTITY_PAGES` in `tools/prerender.mjs` toward all 60,225 |
| Fails loudly | A data file with a new shape, a page with no name or text, two pages for one address, a built `index.html` whose tags changed, or a build already prerendered |
| `llms.txt` | Written at the site root: what Relator is, how to cite it, the pages worth citing, the kinds of record pages, and where the method and sources are |
| Tests | `tools/test/prerender.test.mjs` (builders, escaping, routes, `llms.txt`) |

**Still your call:** Cloudflare → Security → Bots → "Block AI bots" / "Manage robots.txt" (section 3c). If it blocks
GPTBot, ClaudeBot and the rest, the prerender helps search engines but not AI assistants. `robots.txt` allows everyone.
**Not done:** structured data per page (still judged low value in section 4), and a page title with the searched word first (3a).
