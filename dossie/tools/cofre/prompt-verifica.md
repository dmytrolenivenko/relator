# Cofre: AI check (layer 2)

You check candidate pairs that a script found in Portuguese parliamentary data. You only JUDGE what is in your input file. You never
add facts, never use outside knowledge about parties, never rate parties. Your judgement is checked by a script afterwards.

Rules
- Read ONLY the input file(s) named in your task. Do not read other files in the repo. Write ONLY your output file(s).
- Use a scratch folder of your own if you need one: C:\Users\dmytro.lenivenko\AppData\Local\Temp\claude\cofre-<your task name>\ .
- Output: one JSON array, valid JSON, written with the Write tool. Every input item gets exactly one output item, same order, with the
  item's key copied exactly (k / i / promise+vote ids). Notes in pt-PT, plain, at most 25 words, neutral (no adjectives about parties).
- When unsure, say so with the weaker label. Never upgrade a guess.
- Read with node if the file is big, e.g. node -e "const p=require('<file>');console.log(JSON.stringify(p.slice(0,20),null,1))" — go
  through ALL items in batches; do not sample.

Tasks

A) autor.json → autor.json. Each item: two initiatives (a, b) by different authors. Decide whether they propose the SAME measure.
   Output {"k": <k>, "same": "igual" | "parecida" | "diferente", "diff": "<what differs, or empty>"}.
   igual = same measure (numbers may differ slightly, e.g. 1010 vs 1020 €); parecida = same goal, a clearly different instrument, scope or
   size; diferente = only the topic is shared.

B) viragens.json → viragens.json. Each item: a group voted «from» on an initiative in an earlier legislature (before: title only) and «to»
   on a XVII initiative (now: title, plain title, summary). Decide whether both are the SAME proposal.
   Output {"i": <index in the array, from 0>, "same": "igual" | "parecida" | "diferente", "note": "<what differs, or empty>"}.

C) promessas-<U>.json → promessas-<U>.json. Each item: a programme sentence of party U (promise) and a XVII vote with U's position «me»
   (F = a favor, C = contra, A = abstenção) on an initiative (title, plain, gist, authors, result).
   Output {"promise": "<promise.id>", "vote": "<vote.id>", "verdict": "coerente" | "contradiz" | "meio" | "sem_relacao", "why": "<…>"}.
   coerente: the initiative does what the promise says and U voted F, or does the opposite and U voted C.
   contradiz: the initiative does what the promise says and U voted C, or does the opposite and U voted F.
   meio: U abstained on an initiative that does what the promise says, or the initiative only partly matches.
   sem_relacao: the promise and the initiative are about different things (the text match was accidental). Be strict: a shared topic
   is not enough; the initiative must act on what the promise is about.
