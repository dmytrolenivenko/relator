/** Where a value came from. Every fact on the site carries one. */
export interface SourceRef {
  /** Id of an entry in PartiesFile.sources. */
  source: string;
  /** Field of the official file the value was read from. */
  field: string;
  /** Rule applied, in plain words, when the value is computed rather than copied. */
  rule?: string;
}

export interface Fact<T> {
  value: T;
  src: SourceRef;
}

/** Receipt of one official file, as downloaded by tools/. */
export interface Source {
  id: string;
  name: string;
  /** Official page that lists the dataset. */
  page: string;
  /** Exact URL the file was downloaded from. */
  url: string;
  licence: string;
  /** Official page where the licence text is published, when there is one. */
  licenceUrl?: string;
  legislature?: string;
  fileName: string;
  /** Our untouched copy (local path). The site links to its permanent archive copy when there is one. */
  copy: string;
  bytes: number;
  sha256: string;
  /** Last time the official file was checked. */
  fetchedAt: string;
  /** When our copy was taken, if earlier than fetchedAt (the data we publish has not changed since). */
  copiedAt?: string;
  /** Why a fresh download of this file never matches our fingerprint. */
  note?: string;
  /** Day the publisher (dados.gov.pt) last updated the file: the date shown as "dados publicados em". */
  publishedAt?: string;
}

export interface Deputy {
  /** parlamento.pt cadastre id — also the biography page id. */
  id: string;
  name: string;
  district: string;
  status: string;
}

export interface Logo {
  path: string;
  /** Where the image was downloaded from, on the Tribunal Constitucional's site. */
  sourceUrl: string;
  /** SHA-256 of the image as downloaded (and published). */
  sha256: string;
  src: SourceRef;
}

export interface Party {
  code: string;
  slug: string;
  inParliament: boolean;
  name: Fact<string>;
  officialName: Fact<string> | null;
  /** The acronym exactly as the Tribunal Constitucional register writes it (e.g. "PPD/PSD"). */
  registerCode: Fact<string> | null;
  /** The register's note next to the date, e.g. "[ex-MEP-PV]", word for word. */
  registerNote: Fact<string> | null;
  /** ISO date of entry in the Tribunal Constitucional register. */
  registeredOn: Fact<string> | null;
  logo: Logo | null;
  seats: Fact<number>;
  leader: Fact<string | null> | null;
  leaderId: string | null;
  deputies: Deputy[];
  deputiesSrc: SourceRef | null;
}

/** Shape of public/data/parties.json, as produced by tools/parties.mjs. */
export interface PartiesFile {
  generatedAt: string;
  legislature: string;
  totalSeats: number;
  /** Deputies the official file gives no current situation for: not counted, listed as they are. */
  noCurrentStatus?: {
    deputies: { id: string; name: string; district: string; party: string | null; lastStatus: string | null; lastEnd: string | null }[];
    src: SourceRef;
  };
  sources: Source[];
  parties: Party[];
}
