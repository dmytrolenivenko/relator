/** Colour per party code, used to tell parties apart in charts. Not from any official file. */
export const PARTY_COLORS: Readonly<Record<string, string>> = {
  'PSD': '#F28C1E',
  'CH': '#1F2A6B',
  'PS': '#E8559A',
  'IL': '#14A6DE',
  'L': '#8CBF3F',
  'PCP': '#D7141A',
  'CDS-PP': '#0A6FC2',
  'BE': '#8E1537',
  'PAN': '#0B6E4F',
  'JPP': '#29B3A6'
};

/** Any code not in the map (a new party, a rename) gets a neutral grey. */
export const PARTY_COLOR_FALLBACK = '#8A948E';

/** Shown wherever these colours appear. */
export const PARTY_COLOR_RULE = 'Cores indicativas, escolhidas pelo Relator.pt para distinguir os partidos; não vêm dos ficheiros oficiais.';

export const partyColor = (code: string): string => PARTY_COLORS[code] ?? PARTY_COLOR_FALLBACK;
