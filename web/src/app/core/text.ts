/** Search text without case or accents: "habitacao" finds "habitação". */
export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
