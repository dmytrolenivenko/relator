import { Stage } from '../../core/models/activity.models';
import { Position, Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { dateNum as ptDate } from '../../core/format';

export const POSITION_LABEL: Record<Position, string> = {
  F: 'A favor', C: 'Contra', A: 'Abstenção', X: 'Ausente', M: 'Em mais de uma coluna'
};

/** What a missing competent committee is called everywhere: what the source shows, nothing more. */
export const NO_THEME = 'Nenhuma comissão marcada como competente';

/** "2026-06-19" → "19-06-2026" (core/format `dateNum`, kept under this name for the many files that import it from here). */
export { dateNum as ptDate } from '../../core/format';

/** "Anúncio (2026-09-30)" → "Anúncio (30-09-2026)": the same date format as the rest of the site. */
export const ptDateIn = (text: string): string => text.replace(/\((\d{4})-(\d{2})-(\d{2})\)$/, '($3-$2-$1)');

export function authorsText(v: Vote): string {
  return v.authors.names.length ? v.authors.names.join(', ') : 'A fonte não indica';
}

/** The stage line's receipt (vp-stage-line): the words, the stage number and the date, with the rule. Null without a stage or its rule. */
export function stageItem(s: Stage | null | undefined, verifyUrl: string): ReceiptItem | null {
  if (!s?.src) return null;
  const when = s.date ? (s.end ? `Terminou a ${ptDate(s.date)}` : `Última fase a ${ptDate(s.date)}`) : null;
  return { label: 'Percurso', value: [s.label, `Etapa ${s.i + 1} de ${s.n}`, when].filter(Boolean).join('\n'), src: s.src, verifyUrl };
}

/** Every value shown for one vote, each with its source. `withAuthors` is off inside the game. */
export function voteItems(v: Vote, withAuthors = true): ReceiptItem[] {
  const verifyUrl = v.links.official;
  const items: ReceiptItem[] = [
    { label: 'Título oficial', value: v.title.value, src: v.title.src, verifyUrl }
  ];
  if (v.description) items.push({ label: 'Descrição oficial da votação', value: v.description.value, src: v.description.src, verifyUrl });
  if (v.phaseNote) items.push({ label: 'Nota oficial da fase', value: v.phaseNote.value, src: v.phaseNote.src, verifyUrl });
  if (withAuthors) items.push({ label: 'Proposto por', value: authorsText(v), src: v.authors.src, verifyUrl });
  items.push(
    { label: 'Tipo e número', value: `${v.type.value} ${v.number}`, src: v.numberSrc ?? v.type.src, verifyUrl },
    { label: 'Tema', value: v.theme.name ?? NO_THEME, src: v.theme.src, verifyUrl },
    {
      label: 'Datas', src: v.dates.src, verifyUrl,
      value: [
        `Entrada: ${ptDate(v.dates.entrada)}`,
        `Votação na generalidade: ${ptDate(v.dates.generalidade)}`,
        v.dates.finalGlobal ? `Votação final global: ${ptDate(v.dates.finalGlobal)}` : null
      ].filter(Boolean).join('\n')
    },
    { label: 'Resultado na generalidade', value: v.result.value ?? 'A fonte não indica', src: v.result.src, verifyUrl },
    { label: 'Campo oficial "unanime"', value: v.unanime?.value ?? 'vazio', src: v.unanime?.src ?? v.vote.src, verifyUrl },
    // The official line as it is, never a sentence of ours in its place.
    { label: 'Linha oficial da votação', value: v.vote.line ?? 'A fonte não tem linha de votação', src: v.vote.src, verifyUrl }
  );
  if (v.absences) items.push({ label: 'Ausências (campo oficial)', value: v.absences.value.join(', '), src: v.absences.src, verifyUrl });
  if (v.conflict) items.push({ label: 'A fonte contradiz-se', value: v.conflict, src: v.unanime.src, verifyUrl });
  if (v.alsoRecordedAs?.length && v.sameVoteSrc) {
    items.push({
      label: 'Mesma votação registada também em',
      value: v.alsoRecordedAs.map(o => `${o.type} ${o.number} (votação ${o.id})`).join('\n'),
      src: v.sameVoteSrc, verifyUrl
    });
  }
  if (v.finalResult) {
    items.push({ label: 'Resultado na votação final global', value: v.finalResult.value ?? 'A fonte não indica', src: v.finalResult.src, verifyUrl });
  }
  const stage = stageItem(v.stage, verifyUrl);
  if (stage) items.push(stage);
  items.push({
    label: 'Ligações', verifyUrl,
    value: [`Página oficial: ${v.links.official}`, v.links.text && `Texto integral: ${v.links.text}`, v.links.notaTecnica && `Nota técnica: ${v.links.notaTecnica}`]
      .filter(Boolean).join('\n'),
    src: {
      source: v.title.src.source,
      field: 'IniId · IniLinkTexto · IniEventos[].Comissao[].Documentos[] (TipoDocumento "Nota Técnica")',
      rule: 'Página oficial = DetalheIniciativa.aspx?BID= seguido do IniId (o mesmo formato que o ficheiro usa no campo Links). Texto integral e nota técnica = endereços copiados do ficheiro.'
    }
  });
  return items;
}

/** "PSD: 5 na coluna a favor" — from the official counts, else from the named deputies. */
export function dissentSummary(v: Vote): { party: string; position: Position; count: number; names: string[] }[] {
  const out = new Map<string, { party: string; position: Position; count: number; names: string[] }>();
  for (const d of v.vote.dissent) {
    const key = d.party + d.position;
    const row = out.get(key) ?? { party: d.party, position: d.position, count: 0, names: [] };
    row.count++;
    row.names.push(d.name);
    out.set(key, row);
  }
  for (const [party, byPos] of Object.entries(v.vote.counts ?? {})) {
    for (const [pos, n] of Object.entries(byPos)) {
      const key = party + pos;
      const row = out.get(key) ?? { party, position: pos as Position, count: 0, names: [] };
      row.count = Math.max(row.count, n ?? 0);
      out.set(key, row);
    }
  }
  return [...out.values()];
}

const DAY = 864e5;
/** "hoje", "há 7 dias": how long ago a day was, by the reader's own clock (the last step of a row). Empty without a date. */
export function sinceText(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return '';
  const days = Math.max(0, Math.floor((now - Date.parse(iso)) / DAY));
  return days === 0 ? 'hoje' : `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}
