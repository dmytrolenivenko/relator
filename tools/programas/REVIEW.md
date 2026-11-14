# Review prompt (one cheap pass on a random sample of 40 entries)

Give the reviewer (Claude Sonnet) PROMPT.md and a sample file: 40 random entries (fixed seed, so the sample can be
drawn again), each with its segment text, heading and lead. Every quote is already verified by code.

The measure may use the heading/lead for context; that is allowed. For each entry answer:
- `faithful`: yes/no. "no" if `measure` adds, drops or changes meaning, a number, a condition, a scope-limiting word,
  a target, loses a hedge (considers/studies stated as firm), or adds judgement.
- `understandable`: yes/no. Does `measure` make sense on its own to a reader who never saw the programme?
- `isProposal`: yes/no. Is it concrete enough to tell this party apart (the "P" definition in PROMPT.md)?
- `subsOk`: yes / acceptable / no; give `better` when not yes.
- `note`: max 15 words, only when something is no.

Output: `{ "entries": [ { "id", "faithful", "understandable", "isProposal", "subsOk", "better", "note" } ] }`.

The rate of "faithful: no" is recorded in the party file (`verification.sampleReview`). It is not driven to zero:
pages show the quote, and the summary only as a short label (see README.md, «What readers see»).
