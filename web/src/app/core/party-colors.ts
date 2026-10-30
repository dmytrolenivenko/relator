/** Colour per party code, used to tell parties apart in charts. Not from any official file. */
export const PARTY_COLORS: Readonly<Record<string, string>> = {
  'PSD': '#E57001',
  'CH': '#1F2A6B',
  'PS': '#C03D96',
  'IL': '#169BCD',
  'L': '#7C9C00',
  'PCP': '#C4121A',
  'CDS-PP': '#0A6FC2',
  'BE': '#8E1537',
  'PAN': '#405112',
  'JPP': '#1A9479'
};

/** Any code not in the map (a new party, a rename) gets a neutral grey. */
export const PARTY_COLOR_FALLBACK = '#8B958E';

/** Shown wherever these colours appear. */
export const PARTY_COLOR_RULE = 'Cores indicativas, escolhidas pelo Relator.pt para distinguir os partidos; não vêm dos ficheiros oficiais.';

export const partyColor = (code: string): string => PARTY_COLORS[code] ?? PARTY_COLOR_FALLBACK;
