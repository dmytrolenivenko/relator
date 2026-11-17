/** Search text without case or accents: "habitacao" finds "habitação". */
export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** An electoral district as Portuguese says it after "círculo": "do Porto", "dos Açores", "da Madeira", "de Lisboa". */
export const circleOf = (name: string): string => {
  const art: Record<string, string> = { 'Porto': 'do', 'Açores': 'dos', 'Madeira': 'da', 'Europa': 'da', 'Guarda': 'da' };
  return `${art[name] ?? 'de'} ${name}`;
};
