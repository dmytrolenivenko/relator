# Cofre: «Promessa entregue?» (AI check)

Same rules as tools/cofre/prompt-verifica.md (read it first: only your input files, your own scratch folder, valid JSON written
with the Write tool, one output per input item in the same order, keys copied exactly, pt-PT notes ≤ 25 words, neutral, weaker label
when unsure, go through ALL items).

Each item: a 2025 programme sentence of a party (promise) and a law PUBLISHED in this legislature (title, plain title, summary,
authors). Decide whether the law delivers what the promise says.
Output {"promise": "<promise.id>", "law": "<law.id>", "verdict": "cumpre" | "parcial" | "nao" | "sem_relacao", "why": "<…>"}.
- cumpre: the law does what the promise says (the main measure; numbers may differ a little).
- parcial: the law goes in the promise's direction but covers only part of it, or a smaller/different version.
- nao: same subject, but the law does something else or the opposite.
- sem_relacao: different subjects (the text match was accidental). A shared topic is not enough.
