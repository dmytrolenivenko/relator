/**
 * vote-line.mjs — relator.pt
 *
 * Reads an official vote line of the Assembleia da República (the "detalhe" field of the Iniciativas
 * file, also printed on each initiative page) into one position per parliamentary group.
 * Shared by votes.mjs and budget.mjs, so both read a line with the same rule.
 *
 *   The line looks like:
 *     "A Favor: <I>PSD</I>, <I> CDS-PP</I><BR>Contra:<I>PS</I>, <I>Sofia Pereira (PS)</I>"
 *   or, in roll-call votes, "A Favor: 86-PSD, 59-CH<BR>…" (deputy counts).
 *   Tokens are either a party code or a named deputy "Name (PARTY)" voting apart
 *   from their group.
 */
const BUCKETS = [
  [/^a\s*favor$/i, 'F'],
  [/^contra$/i, 'C'],
  [/^absten[çc][ãa]o$/i, 'A'],
  [/^aus[êe]ncia$/i, 'X']
];

/** The official line as plain text, one bucket per line — shown in every receipt. */
export const plainLine = detalhe => detalhe
  .replace(/<BR\s*\/?>/gi, '\n').replace(/<\/?[A-Za-z][^>]*>/g, '').replace(/&nbsp;/gi, ' ')
  .split('\n').map(l => l.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim()).filter(Boolean).join('\n');

export function parseLine(detalhe, parties) {
  const byParty = {};    // party -> Set of buckets its group token appeared in
  const counts = {};     // party -> { F: n, … } in roll-call votes
  const dissent = [];    // deputies named individually
  const unknown = [];

  for (const line of plainLine(detalhe).split('\n')) {
    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (!m) { unknown.push(line); continue; }
    const bucket = BUCKETS.find(([re]) => re.test(m[1].trim()))?.[1];
    if (!bucket) { unknown.push(line); continue; }

    for (const raw of m[2].split(',')) {
      const tok = raw.trim();
      if (!tok) continue;
      const deputy = tok.match(/^(.+?)\s*\(([^)]+)\)$/);
      if (deputy && parties.includes(deputy[2].trim())) {
        dissent.push({ name: deputy[1].trim(), party: deputy[2].trim(), position: bucket });
        continue;
      }
      const rc = tok.match(/^(\d+)\s*-\s*(.+)$/);
      const party = (rc ? rc[2] : tok).trim();
      if (!parties.includes(party)) { unknown.push(tok); continue; }
      if (rc) (counts[party] ??= {})[bucket] = (counts[party][bucket] ?? 0) + Number(rc[1]);
      else (byParty[party] ??= new Set()).add(bucket);
    }
  }

  // The group's position is the column where the party appears WITHOUT a number.
  // "5-PSD" in another column = 5 of its deputies are listed there (they are usually also
  // named). Bare in two columns, or only numbers → no single position in the line ("M").
  // "M" says only what the line shows; it does not claim the group split.
  const positions = {};
  for (const p of parties) {
    const bare = byParty[p];
    if (bare?.size === 1) positions[p] = [...bare][0];
    else if (bare?.size > 1 || counts[p]) positions[p] = 'M';
    else positions[p] = null;
  }
  return { positions, counts, dissent, unknown };
}
