# Pontos: the visual language

One style, always. Full bible with every anchor and variant: `docs/design-explicador.md` in the repo. This page is the working
summary plus the rules for sets, which the bible predates.

## The idea

Every person is **one dot with a face**: two eyes, cheeks, a mouth, two hand dots, a ground shadow. No hair, no clothes, no legs.
Who is who comes from props (a sash, a desk and bell, a portfolio, a pill badge "PM"). If the story has a countable crowd (seats,
voters), a dot *is* that unit, so the reader's own dot, the representative and the majority are the same object from the first
frame to the last.

## Form

- **No outlines.** Fills only. Strokes only for marks drawn on something (mouths, crosses, a string, a road's dashes, bird wings).
- **Soft rounded blocks**: radius 2–4 on paper, 5–9 on props, 12–22 on buildings; round people, trees, windows.
- **Two tones per object**, plus ink at 10–16% for a shade. No gradients on objects (gradients are for light only: pools, shafts,
  haze, lamp glows).
- **Light from the top left**: a small white disc at 25% on round things.
- **Ground shadow**: an ink ellipse at 8–13% under anything that stands.
- **No text in the art**; labels are engine `<text>` with a page-colour halo.

## Palette

Relator tokens: ink `#1C2621` · muted `#56625B` · line `#DDE2DE` · green `#046A38` · red `#DA291C` · yellow `#FFD500`. Votes only:
yes `#2E8540`, no `#C0392B`, abstain `#B9C1BB`. Group colours (fictional parties) are mid-tone and distinct: `#9AA06F`, `#D9B23A`,
`#9A78B8`, `#4C7DAE`, `#B0765A`. Neutral people: graphite `#46423E`, stone `#857B72`, citizen `#C3BAA8`, voters `#CDBBA3`,
`#B5ADA5`, `#D2B2A4`. Art neutrals: stone `#F3ECDF`/`#E4D9C6`, wood `#D4A16E`/`#B98553`, windows `#C3CFD7`, greenery
`#86B592`/`#6E9E7A`, lamp metal `#4F5B57`, lamp glass `#FFE7A0`, roofs `#B7745F` at 16%, a landmark `#C0675A` at 30%.

Phase backgrounds, all at one lightness: cream `#FFF7DD` · sky `#EAF2FB` · sage `#EDF5EE` · sand `#F6F0E4` · lilac `#F1ECF8` ·
blush `#FBEDEB` · paper `#F2F2EC`. Calm and low-saturation; colour is reserved for meaning (groups, votes, the key word). Never neon.

## Sets: ink and white

Sets (rooms, streets, buildings around interiors) are drawn in **ink and white at low opacity**, so the same set takes the colour of
every phase it appears in:
- structure (walls' panelling, pilasters, hills, building blocks): ink 3–6%;
- lines and edges (skirting, cornice, kerb, mullions): ink 5–8%;
- light (window glass, light patches on the floor, haze, pools): white 38–62%; shafts as white gradients from 32% to 0;
- small warm accents only where the real thing is warm: lamp glow, roofs, a landmark.
Crisp shapes, not haze: a set made mostly of white overlays turns the scene into fog. Darker structure + bright openings + light
lying on surfaces reads as a real, lit place.

Sets never carry story content and never use the story's unit shape (no rows of dots as an audience when dots are seats).

## Motion character

Springy but calm. Pops overshoot (`back.out`), landings squash, celebrations wobble (`elastic`), camera moves are slow
(`power2.inOut`). Ambient loops are slow (4–15 s), spline-eased, out of phase. Faces blink every 3.7–5.4 s; bodies breathe 1.4%.

## art.js catalogue (kit)

`ART.attrs(id, cx, bottom, h)` places any symbol by its bottom centre at height h (width from its viewBox). Characters are 40 × 70
world units (`ART.k = .625`); badges and bubbles go above 32.5 units over the feet.

- People: `char-p` (+ `-sad`, `-wow`, `-clap`, `-look`), `char-cit` (+ `-vote`, `-think`, `-cheer`, `-fold`, `-drop`, `-sad`, `-wow`,
  `-clap`), `char-pr` (+ `-wave`, `-desk`), `char-pm` (+ `-wave`, `-sit`, `-point`), `char-min`, `char-min-b` (+ `-sit`),
  `char-leader`, `char-leader-b` (+ `-point`, `-talk`), `char-par` / `char-par-bell` (at a desk), `char-voter-*`.
  Heads for chips: `head-pr`, `head-pm`, `head-par`, `head-cit`, `head-min`, `head-min-b`, `head-leader`, `head-leader-b`.
- Seats / small faces: `dot-f`, `dot-s`, `dot-n`; faces `${mood}${blink}${acc}` (moods f/s/n).
- Buildings: `bld-ar` (parliament), `bld-belem` (palace), `bld-conselho` (+ `-back`/`-front` sandwich), `bld-polling`, `bld-press`.
- Props: `prop-booth` (+ back/front), `prop-urn` (+ back/front), `prop-ballot`, `prop-ballot-fold`, `prop-ballot-sheet`,
  `prop-pencil` (tip at (5,64) of 10 × 64), `prop-paper`, `prop-desk`, `prop-table`, `prop-table-small`, `prop-chair-gov`,
  `prop-tree`, `prop-tree-pine`, `prop-shrub`, `prop-hedge`, `prop-cloud`, `prop-flag-pt`, `prop-bulb` (+ rays), `prop-calendar`
  (+ page), `prop-roll`, `prop-jar` (+ back/front), `prop-plane`, `prop-clock`, `prop-window`, `prop-plant`, `prop-banner`,
  `icon-globe`, `map-pt`, `map-pt-main`, `icon-pt`, `room-sala`.
- Many props already carry their own ambient SMIL (trees sway, shrubs rock, the flag waves, lamps swing, the bulb glows).

New symbols: draw them in the part's script as `<symbol id="pN-…" viewBox="…" overflow="visible">` into `#defs`, by these rules.
