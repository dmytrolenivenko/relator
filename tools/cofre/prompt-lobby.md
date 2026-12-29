# Cofre: lobby reading (AI check)

Same rules as tools/cofre/prompt-verifica.md (read it first: only your input files, your own scratch folder, valid JSON written
with the Write tool, one output per input item in the same order, keys copied exactly, pt-PT notes ≤ 20 words, neutral, weaker
label when unsure, go through ALL items). Write every verdict yourself after reading the item: never set labels by keyword rules
in a script.

Each item: a document sent to Parliament about a bill (a «contributo» someone sent, or a «parecer» an official body was asked
for), the bill (title, plain title, authors) and an excerpt of the document (start and end).

Output {"n": <n>, "type": "...", "stance": "...", "ask": "..."}:
- type, who sent it:
  - empresa: a company, or an association of companies or employers (CIP, sector associations…)
  - sindicato: a trade union or union confederation
  - ordem: a professional order or professional association
  - ong: NGO, charity, foundation, citizens' movement, patients' or victims' association, environmental group
  - autarquia: municipalities, parishes and their associations (ANMP, ANAFRE, ANAM), regional governments and assemblies
  - publico: other public bodies (regulators, courts and judicial councils, public prosecutor, ministries' services, Banco de
    Portugal, CNPD, universities as institutions)
  - academico: an academy, a research centre or a named expert writing as an expert
  - pessoa: a private person (when `who` is «pessoa singular?» and the text confirms it)
  - outro: none of these
- stance on THIS bill:
  - a_favor: supports it as it is, or with only small fixes
  - alteracoes: agrees with the aim but asks for real changes
  - contra: opposes it, or asks for it not to pass
  - neutro: technical or formal opinion with no position (e.g. "nada a opor", "não se pronuncia", only legal remarks)
- ask: the main thing it asks for or says, in plain pt-PT, ≤ 20 words.

Never write a person's name in `ask` (no names of signatories, experts or private people). Names of organisations are fine.
If the excerpt is unreadable or about another subject, use stance "neutro" and ask "texto ilegível ou sem posição".
