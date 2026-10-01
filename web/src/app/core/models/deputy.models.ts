import { Fact, Source } from './party.models';

/** One committee, subcommittee or working group, copied from CadActividadeOrgaos. */
export interface Organ {
  name: string;
  sigla: string | null;
  /** timDes, e.g. "Efetivo", "Suplente". */
  membership: string | null;
  /** cargoDes[].tiaDes, word for word. */
  roles: string[];
}

/** One row of CadDeputadoLegis. */
export interface LegislatureRow {
  legislature: string;
  district: string | null;
  group: string | null;
  party: string | null;
  note: string | null;
}

/** The official biography. A null field means the source does not give it. */
export interface Biography {
  fullName: Fact<string>;
  birthDate: Fact<string> | null;
  sex: Fact<string> | null;
  profession: Fact<string> | null;
  education: Fact<string[]> | null;
  currentRoles: Fact<string[]> | null;
  pastRoles: Fact<string[]> | null;
  titles: Fact<string[]> | null;
  decorations: Fact<string[]> | null;
  works: Fact<string[]> | null;
  committees: Fact<Organ[]> | null;
  subcommittees: Fact<Organ[]> | null;
  workingGroups: Fact<Organ[]> | null;
  legislatures: Fact<LegislatureRow[]> | null;
}

export interface DeputyProfile {
  /** parlamento.pt cadastre id: the same id as the official biography page. */
  id: string;
  name: Fact<string>;
  /** Parliamentary group code, as in parties.json. */
  party: Fact<string>;
  district: Fact<string>;
  status: Fact<string>;
  bio: Biography | null;
}

/** Shape of public/data/deputies.json, as produced by tools/parties.mjs + tools/lib/deputies.mjs. */
export interface DeputiesFile {
  generatedAt: string;
  legislature: string;
  sources: Source[];
  deputies: DeputyProfile[];
}
