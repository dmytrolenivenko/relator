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
  'JPP': '#1A9479',
  /** The coalition PSD + CDS-PP of the 2025 election, counted as one party in the game «Diz e faz». It takes the colour of the party that leads it. */
  'AD': '#E57001',
  /** ADN won no seat in 2025 (1.29%) and plays no game; it is on «O que defendem os partidos», which shows every programme. */
  'ADN': '#6D4C9F'
};

/** Any code not in the map (a new party, a rename) gets a neutral grey. */
export const PARTY_COLOR_FALLBACK = '#8B958E';

/** Shown wherever these colours appear. */
export const PARTY_COLOR_RULE = 'Cores indicativas, escolhidas pelo Relator.pt para distinguir os partidos; não vêm dos ficheiros oficiais.';

export const partyColor = (code: string): string => PARTY_COLORS[code] ?? PARTY_COLOR_FALLBACK;
