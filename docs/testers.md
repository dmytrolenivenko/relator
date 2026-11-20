# Playtester panel

Five fictional playtesters (agents in `~/.claude/agents/`) play every "Vota tu" game. They have portraits in [`testers/`](testers). Three kinds of result:

| Tester | Age | Who | Expected top of the ranking | Must NEVER be in the top 3 |
|---|---|---|---|---|
| Magdalena | 73 | Retired, old-school socialist, still defends Sócrates | PS, then PCP/CDU, Livre, BE | Chega, IL (AD must not beat PS) |
| Jessica | 41 | Nurse, public services and climate | Livre, PS, BE | Chega, IL (AD must not beat PS) |
| Mika | 26 | Warehouse shifts, no clear side | A spread, no single party far ahead | Only Chega + IL, or only PCP + BE |
| Jimmy | 34 | Café owner, lower taxes, less red tape | IL, AD | PCP/CDU, BE, Livre (PS not first) |
| Pedro | 63 | Council clerk, retiring soon, truly undecided | **None, recorded not judged** | none |

## How to read the panel

1. Each tester with an expected result reports **PASS / FAIL**. A FAIL means the scoring or the filtering leans, and the report quotes the screen and rule behind it.
2. The scoring works only if **all four controls PASS together**: left testers never end near Chega/IL, right testers never end near PCP/BE/Livre, and the centre tester is not pushed to an extreme.
3. Pedro is the unknown. Look at: does an undecided person get a mix and not a forced winner; does the result move sensibly when the same questions are answered in another mood; can he see why it came out that way.
4. Magdalena also checks readability for the oldest user: text size, tap targets, speed, jargon.

Rules that apply to every fix they propose: official data word for word, neutral (no ranking of parties as good or bad), no emoji, simple.
