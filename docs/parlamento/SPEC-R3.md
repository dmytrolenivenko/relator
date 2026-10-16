# Round 3: the 10/10 build spec

Sources: Mika (2nd read), the story editor, the fact-checker, Jessica, Jimmy, and Lumi (motion/art, see the end).
Scores before this round (Mika / Jessica / Jimmy / editor-avg): P1 8.5/8/7/8.3 · P2 7.5/6.5/5/6.8 · P3 8/8.5/8/8.

**Target:** every reader ≥ 9.5. Simple enough for a 12-year-old, accurate enough for a constitutional lawyer, and fun.

## Global rules (all parts)

- **Neutral referees.** The President of the Republic and the President of the Assembleia must not look like any party. They are drawn in neutral ink tones (art.js NAVY / PLUM → neutral; Lumi). The PR keeps the sash and the PAR keeps the bell.
- **Farol is now sea blue `#4C7DAE`** (already changed in engine/art/parts). Grey means abstention only.
- **Colour meanings.** Red only ever means *contra/não*, green only *a favor/sim*, grey only *abstenção*. Highlights use ink or the green underline, never red. Example: "O PM **não é eleito**" must not be red.
- **Gender-neutral "tu".** Don't write "imagina que és deputado" or "Ele é eleito"; use "imagina que tens um lugar no Parlamento" and "O Presidente é eleito…".
- **Tallies say sim/não, never "contra"**, e.g. "24 sim, 206 não". The exception is the censura vote, where the people voting are *for* the motion; see P2.
- **Every number on screen has a fonte**, and the parts must not contradict each other. One dataset: XVII legislature, counted 2026-10-10 (engine `XVII`).
- **Plain words before the jargon.** The first time each of these appears, give a one-line meaning in the `<small>`:
  -   - *Mesa* = "o Presidente da Assembleia e a equipa que o ajuda a dirigir as reuniões";
  - *moção* = "uma proposta que a Assembleia vota";
  - *dissolver* = "o Presidente acaba com a Assembleia antes do tempo e marca eleições";
  - *nulo vs branco* = branco is a ballot with no mark; nulo is one filled in wrong (duas cruzes, desenhos) (Lei 14/79 art. 98.º).
  - *artigo* (of a law) = "cada parte numerada da lei".
- **Length targets (phone screens, 390×844):** P1 ≤ 28, P2 ≤ 26, P3 ≤ 32 plus the taps. No more than one screen without text, except during a deliberate camera move.
- **One small guess or tap per part** (fun, and it checks understanding). Every tap or reveal must be scrub-safe and the same scrolling forward and back.
- **The thread.** The citizen voting Moinho (P1) and Inês → João (P1) are the characters who come back. The reader votes in P1, sees "their" party in P2, and holds a Moinho seat in P3.

## Parte 1 · Como é que o teu voto vira lugares?

1. **Opening.** "Tudo começa no teu voto." currently holds about 1.5 screens; cut it to about 0.7.
   - Fix the half-cut clock at the left edge.
   - The strip label must match the scene (it says "Os partidos" on the title card, then "O teu voto").
2. **Ballot and list.** Keep both. Add to the list beat's small line: "Partidos também podem concorrer **juntos**, numa coligação." (CRP 151.º n.º 1; fonte `lista` is already corrected.)
3. **Jars.**
   - Use **Moinho** instead of Ponte, so the citizen's ballot visibly lands in its jar.
   - Wording: «Cada lugar vai para o frasco **mais cheio**.<small>Quem ganha um lugar passa a contar metade. Depois um terço, um quarto…</small>»
   - Then the guess beat: «**Adivinha:** com 15%, quantos lugares tem o Sobreiro?», held for about 1.5 units while the Sobreiro jar wobbles.
   - Then: «**Zero.**<small>Com mais um lugar no círculo, já entrava. Chama-se método de Hondt.</small>»
   - Re-check every number with d'Hondt after the swap.
4. **Brancos e nulos.** Keep the beat and add the plain meaning of *nulo*.
   - Add: «Quem não vota também não muda nada: **são sempre 230** lugares.» (Lei 14/79 art. 13.º and 16.º)
5. **Portalegre vs Lisboa, 230, 116, Inês → João, 4 anos:** keep all of them.
   - Remove the roughly one screen of blank after "Se um deputado sai…".
6. **Ending (start of the thread).** Replace "Quem se senta aqui é escolhido por ti" with «Estes 230 foram escolhidos pelos votos de todos. **O teu também conta.**», then the hook into Part 2: «Mas quem manda no país?»

## Parte 2 · Quem governa? (restructure; target ≤ 26 screens)

1. **Opening callback.** «Votaste no Moinho. **Onde estava o nome do Primeiro-Ministro?**» Keep the magnifier search.
   - Then «**Ninguém** vota no Primeiro-Ministro no boletim.» in ink, not red.
   - Merge the separate "No boletim só há partidos" beat into this one.
2. **116.** One quick line of recall, «Lembras-te? 116 é mais de metade.», over the race to the tape. Don't explain it again.
3. **Belém** (fix the contradiction with the programa beat).
   - «Quem nomeia o PM é o **Presidente da República**.<small>Ouve todos os partidos primeiro.</small>»
   - «O Presidente é eleito **à parte**.<small>Por voto direto, para 5 anos.</small>» Keep the faces ballot and the "5 anos" pill. Cut "Trabalha no Palácio de Belém".
   - «Procura alguém que a Assembleia **não derrube**.<small>Dois ou mais partidos podem juntar-se para apoiar um Governo. E o PM nem tem de ser deputado.</small>» The bubble bar becomes a red "contra" bar that stays short of 116.
   - «O Presidente **não governa**.<small>Nomeia, vigia, e pode travar.</small>»
4. **Ministers and programa.**
   - «O PM escolhe os ministros.<small>O Presidente nomeia-os. A Assembleia não vota cada ministro.</small>»
   - «Governam o país: escolas, hospitais, polícia…» (taxes are set by the Assembleia; the fact-check flagged them as wrong here).
   - Programa: «Basta que **não haja 116 votos contra** o seu programa.» (CRP 192.º n.º 4)
5. **CUT the "O dia a dia" chapter** (the 70/73 grid moves to P3). Replace it with one beat: «O Governo **responde à Assembleia**.<small>Em debates e perguntas, todas as semanas.</small>» (CRP 190.º, 162.º a))
6. **Chapter "Como cai um Governo?"** One compact visual, four cards that light one at a time:
   - **Censura:** the deputies say «Já não vos apoiamos!». Falls if 116 approve.
   - **Confiança:** the Government asks «Ainda me apoiam?». Falls if it fails.
   - **Programa rejeitado:** 116 against.
   - **PM demite-se.**

   Keep the confiança vs censura contrast and the 116 → CAI censura vote, with the tally labelled «a favor da censura: 152» and the caption «**152 aprovam** a censura. O Governo cai.»
   - Define *moção* once.
   - Cut the "Desta vez, passa" detour if needed for length.
7. **Guess tap: "Cai ou fica?"** «O Orçamento **chumbou**. O Governo cai?» Buttons: **Cai** / **Fica**. The reveal is the same whatever is tapped: «**Fica!** A lei não o obriga a sair.<small>Mas o Presidente pode dissolver a Assembleia.</small>»
8. **Real cases**, by a stated rule: «**Todas** as dissoluções desde 2021:». All dates verified by the fact-checker (CRP 133.º e) and 172.º).
   - **2021:** «O Orçamento chumbou. O Governo **não** caiu, mas o Presidente dissolveu.» Chumbo 27-10-2021; dissolução 05-12-2021; eleições 30-01-2022. Sources: rr.pt, 05-12-2021; parlamento.pt.
   - **2023:** «O Primeiro-Ministro demitiu-se.» Demissão 07-11-2023; dissolução 15-01-2024; eleições 10-03-2024. Sources: eco.sapo.pt/2023/12/07/marcelo-assina-decreto-de-demissao-do-governo/ and rr.pt/noticia/politica/2024/01/15/assembleia-da-republica-fica-dissolvida-esta-segunda-feira/362743/
   - **2025:** «O Governo perdeu uma moção de confiança.» Rejeitada 11-03-2025; dissolução 19-03-2025; eleições 18-05-2025. Source: eco.sapo.pt/2025/03/19/marcelo-dissolve-a-assembleia-da-republica-e-convoca-eleicoes

   Shown as three small dated cards on one timeline, each with a fonte. *Dissolver* gets its plain meaning here.
9. **Limits.** «Mas nem sempre pode dissolver.<small>Nos 6 meses depois de a Assembleia ser eleita, nos últimos 6 meses do mandato **do Presidente**, ou em estado de emergência, não pode.</small>» (CRP 172.º)
10. **Gestão**, said precisely: «Se o Governo cai, fica **só a tratar do urgente** até haver outro.» (CRP 186.º n.º 5)
11. **Ending.** «E volta tudo ao início: **ao teu voto**.» The citizen hops in and drops a ballot (reuse the urn squash).
    - End card: «O Presidente nomeia o PM. Mas ele só fica se os 230 deixarem. E os 230, escolhe-los tu.»
    - Hook: «E as leis? Também passam por eles.»

## Parte 3 · Como nasce uma lei?

1. **Opening.**
   - Keep the demo vote. Add «Quase sempre, os deputados de cada partido **votam juntos**.<small>Vota-se de pé ou sentado.</small>» Visual: each party's wedge stands (hops) together. Fonte: Regimento da AR 2023, art. 94.º n.º 1 a) and n.º 3. CRP 155.º n.º 1 says deputies vote freely, so never say "têm de".
   - After PASSA: «Para uma lei, **não é preciso 116**.<small>Basta haver mais sins do que nãos. Os 116 são para coisas raras: derrubar um Governo, insistir depois de um veto.</small>» Part 1's 116 counter slides in with a soft strike, beside the 100:90.
2. **The thread.** «Lembras-te da Inês e do João, do Moinho? **Agora imagina que o lugar é teu.**» No gendered "és deputado".
3. **Ideas gate.**
   - Each of the four other parties refuses exactly one idea, by a stated rule, with a short reason that is not insulting. Add a 4th idea, for example one about money or work so Jimmy's side has something to care about.
   - Add a third answer type, «Abstemo-nos», so the abstention lesson gets used in play.
   - No party may come across as "the yes party" or "the no party".
4. **Who can propose:**
   - keep the four proposers;
   - «…e o **Governo**.<small>As propostas do Governo quase sempre passam: 70 em 73.</small>», moved from P2 with its fonte;
   - «Dos projetos dos deputados, só **1 em cada 4** passa a 1.ª votação.» (119/493, XVII).
5. **Headcount, not a re-vote.**
   - «Antes de ir a votos, **contas apoios**.<small>Só o Moinho: 24 sim, 206 não. Assim, a tua ideia morria.</small>» Visual: hollow forecast dots.
   - While asking for help, show a live «**Faltam N**» counter.
   - During the help panel the room stays in party colours; the real numbers only appear at «Agora, a votação **a sério**.»
   - Replace the instant scroll jump after the taps with a smooth one (about 600 ms).
   - Remove the "↓" glyph from the button label, and fix the "Ir a votos" tap that does nothing when tapped correctly.
6. **Especialidade, in two captions.**
   - «Na especialidade, vota-se **cada artigo**.<small>Cada artigo é uma parte numerada da lei. Numa comissão: poucos deputados, mas cada partido vota com o peso que tem na Assembleia.</small>»
   - «Muda o que combinaste com os aliados.» ("prometeste" is stiff). Cut "Votam artigo a artigo".
   - The pencil must not cover the bill's text.
7. **Votação final global.** «129 de 130 **passaram**.» with a fonte (one dataset, and it must not clash with the end card).
8. **Belém.**
   - «Agora vai a Belém.<small>O Presidente tem 20 dias.</small>»
   - TC: «Nos primeiros **8 dias**, pode pedir ao Tribunal Constitucional.<small>Se os juízes disserem que não respeita a Constituição, tem de vetar.</small>»
   - Veto: «Ou pode **vetar**.<small>Mas se 116 deputados insistirem, tem de assinar. Algumas leis precisam de 2/3.</small>» Visual: the VETO stamp, then the 116 pill goes green and the pen comes back.
9. **"Agora é lei!" → Diário da República.**
   - Close the gap with no caption before the Diário.
   - Fade Belém out before the Diário card; no ghost pill.
   - The law paper stays in front of the Belém door, with no green tint.
10. **Decretos-lei as a short coda after "Agora é lei!"**, so the hero's story finishes first.
    - «Muitas regras são feitas pelo próprio **Governo**: os decretos-lei.» Hold it long enough to survive a fast scroll.
    - «Também vão a Belém. Aqui, o Presidente tem 40 dias.»
    - «Se ele vetar, o Governo **não pode insistir**.<small>Pode mudar o texto, ou levá-lo à Assembleia.</small>»
    - «E a Assembleia pode chamar um decreto-lei para o **mudar** ou para acabar com ele.» (CRP 169.º. Don't mention suspending it.)
11. **Personal end card**, built from the reader's choices:
    - «A tua ideia: «{texto final}». Passou {sim}–{não} · {n} aliados · {k} de 3 frases iguais.»
    - Button «Tenta com menos mudanças» (replays from the idea gate).
    - Fix «Vê como votam →», which does nothing: link it to the relevant app page if one exists, otherwise remove it.
    - Fix the bill character sitting on top of the "6" badge.

## Engine (main session)

Done:
- the footer hides under the gates and the end card;
- Farol recoloured;
- the `lista` citation fixed;
- caption settle, intro and stamp fixes.

To do:
- frame the tall-phone band in the engine, for all parts;
- whatever else Lumi's audit lists as engine work.

## Fact-check notes for builders

- **Presidente da Assembleia** (optional, P3 Mesa beat): «É a segunda figura do Estado: substitui o Presidente da República quando este não pode.» Sources: CRP 132.º; Lei 40/2006 art. 7.º for the protocol ranking.
- **TC:** after a TC "inconstitucional" the Assembleia can confirm the law by 2/3, and even then the President may still not sign. Don't claim he must. Keep the P3 line as written.
- **Gestão:** in 2021 there was no gestão (no fall). In 2023 there was gestão only from 08-12-2023. P2 #10 is worded generally ("Se o Governo cai…"), which is safe.

## Lumi's audit: motion, composition, art (per part)

Times are master time units. Full report frames are in `%TEMP%\claude\lumi-audit\`.
Scores (motion/comp/art): P1 7/6/7 · P2 6.5/6.5/6.5 · P3 7/6.5/7.5.

### Shared art (art.js; the Lumi art agent, landing first)

Contract, so the part agents can plan against it:
- **Same ids, redrawn:** `char-pr*` (neutral ink, cleaner sash), `char-par*` (neutral ink, keeps the bell), hedges/shrubs (round, not slabs).
- **NEW `bld-conselho`:** one shared Conselho de Ministros room. Parts 2 and 3 both use it; drop the part-local rooms.
- **NEW `bld-polling`:** the polling-station interior backdrop (back wall, dado, window), for P1.
- **NEW reaction poses:**
  - `char-p-sad`, `char-p-wow`, `char-p-clap`, `char-p-look` for a party person (`color` = party colour);
  - `char-cit-sad`, `char-cit-wow`, `char-cit-clap` for the citizen (`--dot`).
  All are in the same 64×112 box with the same anchors as `char-p` / `char-cit`.
- Read art.js and art-preview.html for exact ids and viewBoxes once they land. Until then, keep using the old ids.

### Part 1
1. **80.7–83.1, cards → São Bento.** Fly the same card dots, don't hide them. `#ext` fades in at about .3. Keep the arc peaks below world y 330, out of the caption.
2. **86–88.4, door push.** Push to scale 8–10, so the door glow (room colour) fills the frame, and cut on that colour. Start the dots at 6.6. No empty room with the Mesa label sitting on the footer.
3. **40.4–41.7, map → jars.** Pop the jars during the pan; no empty sage frame.
4. **24.2–26, urn → Lisboa.** The urn leaves its table behind (`prop-table-small` is inside `#urnIn`). The camera follows .2 later.
5. **4.3–4.8, ballot close-up.**
   - Opacity in .15, so no banner shows through.
   - The ballot's y tween ends with the camera.
   - `char-cit-vote` shows the X before it is drawn; fix that.
6. **Dead stretches** at 61.5–64.5 (Sobreiro), 68–70.5, 73–75.5 and 112–114: give each a small motion or cut it.
7. **Composition.**
   - On the tall phone, the polling station, the ballot close-up and the jars sit low. Retarget the camera `vy` so the focal point is around stage y 400, and use `bld-polling` as the back wall.
   - The flag pole sits at x 5; the voters overlap.
8. **Emotion.**
   - Moinho at 0 in Portalegre: the Moinho dot goes `-sad`.
   - Sobreiro at 15%/0: `-sad`, then `-wow` at "com mais um lugar já entrava".
   - End payoff: a stadium wave through the 230 dots, plus the citizen's hop.
9. The brancos/nulos tray is a thin grey bar: make it a real tray. The "4 anos" calendar is lost in the well: make it bigger.

### Part 2
1. **61.4–64.6, Conselho → programa.** Hide `#leaders` first, fade `#street` before LD-1, and match-cut in about 1.8. Use the shared `bld-conselho`.
2. **PM pill fall.** Do a real arc to the floor (`power1.out` up, `power2.in` down), rotate ≤180°, land with a squash, and finish the fade at the landing. Never upside-down and still visible.
3. **Dead stretches** at 7.5–9.5, 48–49.5, 57–59.5, 84–86.5 and 98.5–101.
4. **Edges.** The magnifier is half visible at 1–2 and reappears at 10. The "Dia-a-dia" board is being cut anyway (spec).
5. **Emotion.**
   - The leaders look at the new PM, and hop when the PM pill lands (`elastic.out`).
   - The PM goes `-sad` when the Government falls.
   - Add a .15 anticipation lift before every stamp.
6. The "?" on the finish tape and the ghost PM pill are too small and faint. The magnifier ring outline (5.6 u) breaks the no-outline rule: make it a filled ring.

### Part 3
1. **28.4–30.4, back to the Mesa.** `#mesa` fades in only at 11.6 (it was 10.4) and the pan is 2.2, so no label sweeps through the caption.
2. **97.5–99.5, Belém → Conselho.** Pull out to the EXT framing first, then tilt. (The decretos move to a coda, so re-stage this anyway; use the shared `bld-conselho`.)
3. **22.6–23.5, proposers row.** Pop the first proposer during the camera move.
4. **Dead stretches** at 39–41 and 58–60.5.
5. **Edges.**
   - The "20 000" counter is clipped at the right (28.0).
   - The "Deputados" and "PALÁCIO DE BELÉM" labels touch the left edge.
   - The standing minister is cut on the right (99.5–102).
6. **Hidden things.**
   - The hero stands on the 24/206 tally (45–47).
   - The hero hides behind the Diário during its own celebration (119–122): put the bill ON TOP of the Diário, with the confetti centred on it.
   - Confetti must not cover the caption.
7. **The bill.** Snap between text and grey lines instead of cross-fading (30.0). The bill's sad face and tear (37–39) and its final-vote cheer happen at about 25 px: frame a two-shot at scale ≥ 2 for those beats.
8. **On the closing board,** the São Bento and Belém icons are too pale.
