import { dateNum, eurCent, eurFull, eurShort, plural } from '../../core/format';

// The formatters live in core/format; re-exported for the entity screens.
export { eurCent, eurFull, eurShort, plural };

/** Today as dd-mm-aaaa (the "consultado em" of Como citar). */
export const today = (): string => { const d = new Date(); return dateNum(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); };
