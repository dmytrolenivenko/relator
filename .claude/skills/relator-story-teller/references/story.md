# From a scheme to a beat sheet

The user gives a scheme in free text: a topic ("how a law is made"), a list of steps, facts, maybe a rough order. Turn it into a
beat sheet, show it, wait for approval, then build. The beat sheet is the contract: after approval, build without asking again
unless a fact is missing.

## Shape of a story that works

- **Parts.** A big subject splits into separate parts of 70–120 s of timeline each (≈ 20–30 steps). Relator: Partidos
  (your vote → seats) · Quem governa (who picks the PM) · Uma lei (how a law passes). Each part stands alone and links to the next.
- **Phases** (4–8 per part): named chapters with a background colour and an icon; each gets a title card. Phase 0 has no card
  (the intro already names the part).
- **One sentence per screen.** A caption is one short sentence (≤ ~60 characters), optionally a `<small>` line of plain detail
  with a `fonte` chip. Key word marked: `.g` green (good, yes), `.r` red (no, falls), `.u` underline (the concept being taught).
- **Start from the reader.** The first scene is the reader's own act ("Votaste no Moinho"); the last scene returns to it
  ("E volta tudo ao início: ao teu voto"). The middle shows the machinery as things that move, never as a diagram.
- **A misconception early.** Name what people wrongly believe and show it is not there ("Onde estava o nome do Primeiro-Ministro?"
  → a magnifier searches the ballot → "Ninguém vota no Primeiro-Ministro no boletim").
- **Numbers as things.** 230 seats are 230 dots; 116 is half of them lighting up and a finish tape breaking; "contra: 88" is a red
  bar stopping short of the 116 mark. The reader never computes.
- **Real examples after the rule.** Teach the rule with the fictional cast, then show the real dated cases (2021, 2023, 2025) as
  rows on a timeline, each sourced.
- **One or two taps per part, at most.** A question the reader can actually guess ("O Orçamento chumbou. O Governo cai?" Cai /
  Fica). Either answer gets the same reveal; the rest of the part is appended after the tap.
- **A payoff and a loop.** The last scene closes the loop of the part (the seats come out of the urn; the journey board's arrow
  returns to "Votas"), then the end card links onward.

## Split into steps (by logic, never by time)

In step mode (the default, engine.md) the reader advances one step per action, so the split *is* the story's rhythm. The user's
rule: "split LOGICALLY, not by time: the story sometimes moves faster for our brain, sometimes slower." Each step ends on a **rest
frame**: a finished picture with its sentence up, which a reader could look at for ten seconds. What that meant in practice
(Relator Part 1: 25 captions became 27 steps, tuned with the user in the browser):

- **Every explanation sentence is its own step.** Two sentences never share a step, unless the second is the payoff of the first
  and they read as one beat (see the ending, below).
- **A sentence can own two steps when it is "set up, then act".** "Se um deputado sai…": first Inês in her seat and on the list,
  then she leaves and João comes in. Rest on the setup, so the reader sees what is about to change.
- **One card (one row, one case) per step, even when two share a sentence.** Relator Part 2's programa and demissão cards came in
  one step under "Também cai se o programa for rejeitado… …ou se o PM se demitir"; the user split them, one card per swipe.
- **Show the rule, then play it out.** d'Hondt: the first seat jumps and its jar shows ÷2 (rest), then the other four seats.
- **A question is a rest.** "Adivinha: com 15%, quantos lugares?" gets its own frame; the answer comes with the next action.
- **A transition with no sentence belongs to the next sentence's step.** Rolling the list back and folding the ballot belongs to
  "Dobras o boletim e pões na urna", so that caption starts with the fold. The camera moving to the next scene opens the next step.
- **Merge steps whose rest frames look nearly the same.** Two frames that differ only by a caption or a pose read as a step that did
  nothing.
- **The ending, as the user tuned it:** step A = the road walked + the loop arrow back to the start (rest on "O caminho do teu voto");
  step B = "O teu também conta" + her pop-in and clap + the hook into the next part + the end card. The user tried and rejected
  both "everything in one step" and "the hook alone as a step".
- **Step lengths come out of the logic:** 1–5 s each, about 3 s on average. Don't trim a long action to fit a number. Split it only
  if it holds two ideas.
- **Expect the user to tune the split in the browser.** Give them `#N` links to the steps that changed. Splits and merges are
  quick edits (a `rest()` added or removed, sometimes one caption moved), so propose, let them play it, adjust.

When converting an existing scrubbed part, read the timeline with each beat's absolute times, then place every rest just before
the next motion (engine.md, *Placing rest frames*). Where a rest would land mid-motion, retime the part (shift a block by .5 s,
move a caption), not the rest. Change form, not content.

## Carry-overs (the continuity plan)

For every scene boundary, write what carries over. Patterns:

| pattern | example |
|---|---|
| the object becomes the next object | the urn becomes Lisboa on the map |
| the parts of one thing fly into the next | each party dot on the ballot flies to its block of seats and seeds it |
| a thing travels while the camera follows | the programme rises off the table and flies to the Mesa as the camera pans to the room |
| a character walks into the next scene | the leaders hop down from their seats and walk down the road to Belém |
| an iris opens from / closes onto a point | the closing board opens from the PM and closes onto the little walker, whose big twin carries on |
| the same set changes state | the full chamber empties seat by seat (dissolution), the empty room stays for the timeline |

## Sets plan

Give every scene a set and lay the sets out in one world, left to right in story order, so camera moves travel over real space:
booth (x −600) · chamber (0–400) · street (420–1400, with the palace at 560–860) · office (1400–1800). Name each set's ambient life
(window light + dust; city + birds + lamps; lamp glow; clock). A scene that is a "board" (cards, a timeline, a summary) still gets a
set: the room behind it, dimmed, or a paper with a grid and light.

## The beat sheet template (what to show the user)

```
PART 2 · Quem governa (≈ 95 s of timeline)
Payoff: after your ballot, the new Assembleia bursts out of the urn.

Phase 0 · No boletim (lilac) · set: the voting booth (panel, lamp, ledge, pencil on a string)
  1. "Votaste no Moinho. Onde estava o nome do Primeiro-Ministro?"
     The ballot pops onto the ledge; the pencil writes your X; a magnifier searches every row.
  2. "Ninguém vota no Primeiro-Ministro no boletim." + small: só há partidos…
     A "Primeiro-Ministro" pill appears and is crossed out.
     → carry-over: the five party dots lift off the ballot and fly, as a flock, into the chamber as the camera pans; each seeds its seats.
  3. "Quem governa depende destes 230."  (set: the chamber with windows, light on the floor, dust)
Phase 1 · Ninguém tem 116 (sky) …
  …
TAP · "O Orçamento chumbou. O Governo cai?" Cai / Fica → same reveal: "Fica!"
Phase 6 · E depois? …
  9. Closing board: the journey in six stops; the arrow loops back to "Votas".
 10. The citizen drops a ballot; the 230 seats burst out of the urn.

Facts to source: art. 187.º CRP (PM named by the President) · art. 195.º (when a Government falls) · 2021/2023/2025 dates …
Open questions: none / [list]
```

Keep it to what the user needs to approve: scenes, captions, the carry-overs, the sets, the tap, the payoff, the facts. No code.
Number the beats as **steps** (one numbered line = one action of the reader, ending on its rest frame), and mark a sentence that
owns two steps as `4a / 4b`. The step list is what the user will tune later.

## Improving an existing story

In IMPROVE mode the story is usually fine; leave captions and facts alone unless something is wrong or unclear. Typical story-level
lifts that are allowed without asking: adding a carry-over where there is a cut; turning a static "board" into an acting one;
adding a payoff where the part just stops; replacing a number shown as text with the thing itself.
