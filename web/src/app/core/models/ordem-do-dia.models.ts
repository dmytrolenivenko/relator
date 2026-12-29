import { Source, SourceRef } from './party.models';

/** An initiative a point links, as the agenda writes it (tools/lib/ordem-do-dia.mjs). */
export interface AgendaItem {
  /** The official page's BID, which is also the initiative's id on this site. */
  bid: string;
  /** "Projeto de Lei", "Proposta de Lei", "Apreciação Parlamentar"… */
  kind: string;
  number: string | null;
  /** The author as written in brackets: a party code, or GOV for the Government. */
  party: string | null;
  title: string | null;
  /** The site has its own page for it (/iniciativa/:bid); otherwise parlamento.pt. */
  page: boolean;
}

/** One numbered point of a sitting; `heading` is null when the number was written inside the link. */
export interface AgendaPoint { n: number | null; heading: string | null; items: AgendaItem[] }

/** One plenary sitting. */
export interface AgendaDay {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  time: string | null;
  meeting: string | null;
  points: AgendaPoint[];
  /** A point whose heading starts with «Votações». */
  votes: boolean;
}

/** ordem-do-dia.json (tools/ordem-do-dia.mjs): optional, the home shows nothing of it when it is absent. */
export interface OrdemDoDiaFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  src: SourceRef;
  days: AgendaDay[];
}
