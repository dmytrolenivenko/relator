# Parlamento v7: plan

Goal: take the explainer from about 5/10 to 9/10. That means one art style (Pontos), no blinking, good on phone and PC, and the facts a voter actually needs.
Style reference: `style-options.html`, tab A.

## Phase 1 · Engine (engine.js / engine.css): shared by all three parts

1. **The blink.** Frames 0–7 of part 1 stack six transitions in about 360 px of scroll:
   - the intro fades out
   - a bg circle wipes the white page
   - the title card pops in
   - the scene pops in
   - the first caption lands on the still-visible card
   - the camera cuts to the ballot

   Fix:
   - the page starts in the first phase's colour, and phase 0 has no wipe
   - the master is drawn at t=0 before the intro shows, so the scene sits ready behind the intro
   - `cap()` can never start before the current title card has left (the engine pushes it back)
   - the intro fade and the first title card come from the same scroll, not two separate ones
2. **Title-safe zone.** Captions get a soft panel in the page colour (`--bgc`), so dots and art never run through the text. This was the problem in the screenshots of the hemicycle under "Outros votos…" and of "A tua ideia vira um projeto de lei".
3. **Scroll smoothing.** Replace "a new gsap tween on every scroll event" with one rAF lerp toward the target time. This gives less churn and no stutter on fast flicks.
4. **PC layout** (≥ 960 px wide, landscape):
   - captions and title card in a left column
   - the stage in the right ~60%
   - gate and end cards under the stage

   Phone stays exactly as it is.
5. **Low-end phones.** Skip the per-dot scale pop when `navigator.hardwareConcurrency <= 4`, and fade dots in instead.

## Phase 2 · Art (art.js): rewrite in Pontos and keep every symbol id and viewBox

- **People** are one dot with a face, plus two hand dots and a ground shadow. Characters get feet at y≈107 in the 64×112 box. The dot is r≈26, so scenes keep their anchor points; head-relative offsets get fixed in Phase 3.
- **Who is who** comes from props only. Never use hair, clothes or a different body shape.
  - President of the Republic: navy dot with the green/red sash
  - PM: the party's dot with a yellow "PM" pill
  - President of the Assembleia: plum dot behind the desk, with the bell
  - ministers: party dot with a small portfolio badge
- **Buildings** (São Bento, Belém, press) and **props** (urn, booth, jar, calendar, desk, clock, table): soft rounded blocks, 2 tones, dot windows, no outlines, one ground shadow.
- **Motion vocabulary** (every part uses these and nothing else):
  - pop = back.out(2.4)
  - move = power2.inOut
  - land = a small squash (scaleY .9 → 1)
  - characters blink and hop
  - the carried object is the transition between scenes
- `STYLE.md` is rewritten as the Pontos bible.

## Phase 3 · Parts: one agent per file, in parallel

Each part:
- re-frames scenes for the new art
- fixes overlaps (two scenes on screen at once, dots over titles)
- holds each beat before the next one starts
- adds the missing content below, about 3–5 beats per part, one short sentence each, with a `fonte` button

**Parte 1 · Partidos**
- Your vote only counts in **your** círculo. In Portalegre (2 seats) a vote for a small party elects nobody; in Lisboa (48) the same vote can.
- Blank and spoiled votes elect nobody.
- Set up "116 of 230 = maioria" and "4 anos", because part 2 depends on them.
- If a deputy leaves, the next name on the list takes the seat.

**Parte 2 · Governo**
- The President of the Republic is elected **separately**, by direct vote, for 5 years.
- The PM is not elected and doesn't have to come from the biggest party. What matters is not being rejected by 116.
- Ministers are chosen by the PM and appointed by the President. Nobody votes for them.
- The Orçamento: if it fails, the government doesn't fall by law, but that is how the 2021 dissolution happened.
- Moção de confiança: the government asks for support and falls if it doesn't get it.
- Dissolution limits: not in the 6 months after an election, nor in the President's last 6 months. While waiting, there is a governo de gestão.

**Parte 3 · Lei**
- Who can propose a law: deputies, the Government, regional assemblies, and citizens with 20 000 signatures.
- Three votes: generalidade → especialidade (in committee, the "meses") → votação final global.
- The President can send a law to the Tribunal Constitucional instead of vetoing it.
- **Decretos-lei:** the Government makes most rules itself. A veto on those is final.
- Some laws need 2/3, not 116, to override a veto.

## Phase 4 · QA

- Screenshot every phase at 390×844 and 1440×900, plus the first 10 scroll frames of each part (the blink check).
- Mika reads all three parts on a phone and reports what's still unclear.
- Fix, then show the user.

## Status · paused 2026-10-15 18:45

- **Phase 1 (engine): done.**
  - The blink is fixed (phase 0 has no wipe or card, the master is drawn at t=0 before reveal).
  - Caption veil, one caption at a time, smooth rAF scroll follow.
  - PC layout ≥ 960 px; LITE dots on weak phones.
  - Verified by screenshots.
- **Phase 2 (Pontos art): done** by Lumi.
  - art.js, STYLE.md and art-preview.html are redrawn; all 115 ids are kept.
  - Anchors: head top y 55, dot centre (32,81), feet 107; `-sit` head top 48.6; desk scenes head top 16.
  - Citizens recolour via `--dot`, party characters via `color`.
- **Phase 3 (parts): in progress (resumed 2026-10-15 20:18).**
  - All three part agents edited their files until about 19:40, then hit the session limit. They were resumed after the 8pm reset.
  - Remaining work: each agent's own QA (blink check, scroll-back, PC shots) and its report.
  - **Parte 1: done.**
    - Beats added: your círculo (Portalegre 2 vs Lisboa 48), brancos/nulos, 116, 4 anos, substitution.
    - Pacing is now 24 vh per time unit.
    - Backup: %TEMP%/claude/p1/1-partidos.orig.html.
  - **Parte 2: done.**
    - Beats added: PR elected separately for 5 years, PM not elected (116 rule), ministers, Orçamento + 2021, moção de confiança, dissolution limits + gestão.
    - Overlays are removed and the Conselho room moved out of frame.
    - Open: the bigStamp origin drifts on rewind, an empty band on 844-tall phones, minister faces repeat in pairs, and the "142" is an invented number.
  - **Parte 3: done.**
    - Beats added: who can propose (20 000), the three votes, Tribunal Constitucional, veto with 116 or 2/3, decretos-lei with a final veto.
    - Wording to approve: "Muitas regras", "promulgou", "só valem depois de publicados".
    - Open: the decreto scene is small, and the proposers row leaves empty floor on phone.
  - **engine.css (PC):** the stage fades in at its left edge (5% mask), so it no longer stops at a hard line. The art is drawn 1.2× larger by cropping the top band (y<130, kept for phone captions). Verified at 1440×900.
  - Known scene problems from the art handover:
    - 2-governo: hair/beard overlays `p2-lead-grey`, `p2-lead-b-gl`, `p2-min-sit-grey` float above the dots; the PM badge sits at −76 and should be about −36; the ministry icons and `p2-chair` are oversized.
    - 3-lei: remove the `p3-penhand` overlay; the mascot's stick limbs become hand dots.
    - 1-partidos: the folded ballot lands at y 524 and should be about 548; the intro hides the citizen.
- **Phase 4 (QA): in progress (2026-10-16).**
  - Mika's first read scored Part 1 8, Part 2 6.5, Part 3 7.
  - **Engine fixes, verified:**
    - Captions wait for the intro.
    - Shorter fades; when scrolling stops mid-fade, the caption settles fully on or off (1 half-faded stop in 93, was about 1 in 10).
    - The old caption is gone before the new one arrives.
    - closeGate(nudge) lets Part 3's taps land at the segment start.
    - bigStamp pivots on its centre (svgOrigin), with a frame sized to the word.
  - **Part fixes, verified:** each opening scene now builds behind the fading intro, so there is no blank frame.
  - **Polish round 2 (three agents):**
    - Part 2: down to 30–34 screens; confiança vs censura; a coalition line; tall phones.
    - Part 3: dead air; down to 34–38 screens; plain-words especialidade; Belém timing; decreto scene.
    - Part 1: the 116 counter label; faces; the flag.
  - **Round 2: done.**
    - Screens: Part 1 30.9, Part 2 32.6 (was 40.2), Part 3 36.6 (was 49).
    - settle() now always lands on the side where a caption is shown: 1 half-faded stop in 243.
  - **Now:** Mika's second read is running.
- **Facts checked:**
  - CRP arts. 128, 136, 167, 172, 193, 195 (parlamento.pt).
  - 20 000 signatures (Lei Orgânica 1/2016).
  - Lei 14/79: art. 16 = método de Hondt per círculo; art. 18 = a vacancy is filled by the next name on the same list. A deputy who becomes a minister is also replaced.
  - **Still to check:** the article for "brancos e nulos não contam" and the article for the círculos (the brief says art. 12).

## Phase 5 · 10/10 (asked 2026-10-16: "opus magnum", no rush to prod, best version tomorrow)

1. **Audit, in parallel:**
   - Mika's second read (phone).
   - A fact-checker on every claim, number and citation against primary sources (CRP, Lei 14/79, Lei 17/2003, CNE map, Regimento).
   - A story editor on the explanation: is it simple enough for a 12-year-old, still accurate, and fun? It looks at the arc across the three parts, metaphors, delight moments and cuts.
   - Then Jessica and Jimmy check fairness and neutrality from left- and right-leaning views.
   - Lumi does a frame-by-frame art and motion critique on phone and PC.
2. **Story review.** Decide what to add, cut or merge, and whether any part should be restructured. One idea per screen; nothing a voter needs is missing; nothing they don't need stays.
3. **Build round, one agent per part.** All findings go in together: facts, story, art, motion. I own the engine (smoothness, tall phones, transitions).
4. **Re-review with all readers.** Repeat 3–4 until every reader scores at least 9.5.
5. **Final pass:**
   - every beat on phone and PC;
   - the first 10 scroll frames of each part;
   - forward = back;
   - reduced motion;
   - a slow phone (LITE).

### Round 3 status (2026-10-16, night)

- **Audits done:**
  - Mika 2nd read: 8.5 / 7.5 / 8.
  - Jessica: 8 / 6.5 / 8.5.
  - Jimmy: 7 / 5 / 8.
  - Story editor: about 8.3 / 6.8 / 8.
  - Lumi motion/comp/art: 7/6/7, 6.5/6.5/6.5, 7/6.5/7.5.
  - Fact-check: 3 errors, 8 misleading, 6 missing; the follow-up verified the dissolution dates, the Regimento and the TC rules.
- **Everything is merged into SPEC-R3.md**, the single brief for the builders.
- **Engine, done this round:**
  - lista citation;
  - Farol is now sea blue #4C7DAE;
  - the footer hides under panels;
  - tall-phone framing (frameStage, all parts);
  - a card clears any live caption first;
  - the veil follows captions only (no band during wipes);
  - the PC stage fades across the caption column (no floor seam).
- **Running:** the Lumi art agent (art.js: neutral referees, bld-conselho, bld-polling, reaction poses) and three part builders (P1, P2 restructure, P3).
- **Next:** all readers again (Mika, Jessica, Jimmy, story editor, Lumi). Repeat until everyone scores 9.5 or more.

### Paused 2026-10-16 ~08:50 (user: "stop for now, continue later")

- **Round 3 builders stopped before editing the part files.** The 3 part HTML files are unchanged since 01:25. Only art.js was edited (neutral referees; it was mid-way through the rest of the art list).
- **Backups:**
  - %TEMP%\claude\p1r3\1-partidos.before.html
  - %TEMP%\claude\p2r3\2-governo.before.html
  - %TEMP%\claude\p3r3\3-lei.before.html
  - %TEMP%\claude\art-r3-backup.js (art)
  - %TEMP%\claude\so\engine.pre-r3.js / .css (engine)
- **Where each agent stopped:**
  - Art: almost done (neutral referees in; it was about to render the PC preview and report).
  - P1: had only just started (backup + reading the spec).
  - P2: mid-QA; fixing its CDP helper.
  - P3: mid-work.
- **To resume:** SendMessage to each builder ("continue from where you stopped"), or start fresh agents from SPEC-R3.md. Then run the full review round (Mika, Jessica, Jimmy, story editor, Lumi).

### Phasing and token budget (user, 2026-10-16 ~09:50)

- **Phase B, build:** P1, P2 and P3 builders run in parallel to completion, with no reader reviews meanwhile. Their QA stays lean: numeric DOM checks first, few screenshots. The main session runs cheap numeric checks only.
- **Phase R, review (at the end, budget about 1.5M tokens):** Mika, Jessica, Jimmy, the story editor and Lumi, on the finished build.
- **Phase F, fix:** from the review findings.

### Build phase B done (2026-10-16 ~10:30)

- **P1:** 27.7–28.7 screens, every spec item done. Its rewind bugs (blank map, stuck card) came from negative tween positions in engine phase()/cap(). Fixed with Math.max(0, …) and verified with P1's real.mjs.
- **P2:** about 26 screens, every spec item done. Open: re-run forward/back (t=16 and t=38 failed before the engine fix); PC and dead-stretch passes.
- **P3:** 32.7 screens with the taps, every spec item done. «Vê como votam» removed. Open: forward/back is unverified; the coda minister is small.
  - Engine request: segments added after a tap come in part-played; build them paused in addSeg.
- **Engine requests not done yet:**
  - gsap.defaults({ lazy: false }) globally;
  - an option to skip the 22% stage lift under a gate;
  - addSeg building tap segments paused.
- **Next:** the R phase (all five readers, about 1.5M tokens), when the user's budget allows. Then F.
