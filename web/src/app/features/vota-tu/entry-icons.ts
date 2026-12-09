/*
 * The small drawings of the game entry (plan docs/ToDo/plano-abertura-jogos.md §3.1). Pure: no imports.
 * F2 holds the six emblems (the picture each game is known by, also the one its opening and its end moment close). The line icons of the
 * life cards come with the pickers that use them (F4–F7).
 */
/** 48 × 48 drawings in neutral ink on white (the tile sets stroke and fill); a game id → its shapes. */
export const EMBLEMS: Record<string, string> = {
  mini: '<rect x="9" y="13" width="14" height="21" rx="2" transform="rotate(-14 16 24)"/><rect x="24" y="13" width="14" height="21" rx="2" transform="rotate(14 31 24)"/><rect x="17" y="10" width="14" height="21" rx="2"/>',
  funil: '<path d="M7 12h34L28 26v12h-8V26Z"/><path d="M5 21h38" stroke-width="3"/>',
  cegas: '<path d="M5 9h8v7h8M5 23h8v-7M5 27h8v7h8M5 41h8v-7M21 16h6v9h6M21 34h6v-9" fill="none"/><circle cx="39" cy="25" r="5" stroke-dasharray="2.5 2"/>',
  cartas: '<path d="M5 37a19 19 0 0 1 38 0" fill="none"/><path d="M13 37a11 11 0 0 1 22 0" fill="none"/><path d="M24 12v25" stroke-dasharray="2.5 2.5"/>',
  claras: '<rect x="3" y="18" width="12" height="10" rx="1.5"/><rect x="18" y="15" width="12" height="10" rx="1.5" transform="rotate(-6 24 20)"/><rect x="33" y="18" width="12" height="10" rx="1.5"/>',
  duo: '<circle cx="12" cy="14" r="6"/><circle cx="36" cy="14" r="6"/><path d="M3 38c0-9 4-13 9-13s9 4 9 13z"/><path d="M27 38c0-9 4-13 9-13s9 4 9 13z"/><path d="M3 43h42" fill="none"/>'
};

/** The goal node of the step bar: a small flag (D5), `currentColor`. */
export const FLAG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

/** A tick for a done step, `currentColor`. */
export const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7"/></svg>';

/** Line icons for the theme tiles (24 × 24, stroke `currentColor`). Allowed on the Vota tu entry only (plan D1, design.md principle 6). */
const LINES: Record<string, string> = {
  casa: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  saude: '<path d="M12 20s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.8C20 15.4 12 20 12 20Z"/>',
  trab: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  imp: '<circle cx="12" cy="12" r="9"/><path d="m9 15 6-6"/><circle cx="9.3" cy="9.3" r=".9"/><circle cx="14.7" cy="14.7" r=".9"/>',
  ref: '<circle cx="10" cy="5" r="2"/><path d="M10 8v6l-3 6M10 14l3 6M10 10l5 2M17 12v8"/>',
  filhos: '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4Z"/><path d="M20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6Z"/>',
  seg: '<path d="M12 3 20 6v6c0 4.5-3.5 7.5-8 9-4.5-1.5-8-4.5-8-9V6Z"/>',
  imig: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  doc: '<path d="M6 3h9l3 3v15H6Z"/><path d="M9 10h6M9 14h6M9 18h4"/>',
  cultura: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  economia: '<path d="M4 20V11M10 20V4M16 20v-7M2 20h20"/>',
  agricultura: '<path d="M12 21V8"/><path d="M12 12c-4 0-6-2-6-6 4 0 6 2 6 6ZM12 16c4 0 6-2 6-6-4 0-6 2-6 6Z"/>',
  defesa: '<path d="m12 3 2.6 5.6 6 .7-4.4 4.1 1.2 6L12 16.5l-5.4 2.9 1.2-6L3.4 9.3l6-.7Z"/>',
  justica: '<path d="M12 4v16M5 20h14M5 7h14"/><path d="m7 7-3 7a3 3 0 0 0 6 0ZM17 7l-3 7a3 3 0 0 0 6 0Z"/>',
  ambiente: '<path d="M5 19c0-8 5-13 15-14 0 10-5 15-13 14Z"/><path d="M5 19c3-5 6-8 10-10"/>',
  externos: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
  reforma: '<path d="m3 9 9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18"/>'
};
/** Which line a theme key draws: a life card id, or an area key ('social:saude' → by its last part); anything else is a document. */
const LINE_OF: Record<string, string> = { casa: 'casa', saude: 'saude', salario: 'trab', impostos: 'imp', pensoes: 'ref', filhos: 'filhos', seguranca: 'seg', imigracao: 'imig',
  habitacao: 'casa', educacao: 'filhos', financas: 'imp', trabalho: 'trab', justica: 'justica', cultura: 'cultura', economia: 'economia', agricultura: 'agricultura',
  defesa: 'defesa', ambiente: 'ambiente', externos: 'externos', reforma: 'reforma' };
export function iconSvg(key: string, size = 24): string {
  const last = key.split(':').pop() as string, name = LINE_OF[key] ?? LINE_OF[last] ?? 'doc';
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINES[name]}</svg>`;
}
