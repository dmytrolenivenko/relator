// Synthetic rows only: invented companies, fictitious NIFs built to pass the check digit. Never a real row.
import { checkDigit } from '../lib/base.mjs';

/** A valid NIF from its first 8 digits. */
export function nifFrom(first8) {
  let s = 0;
  for (let i = 0; i < 8; i++) s += Number(first8[i]) * (9 - i);
  let c = 11 - (s % 11);
  if (c >= 10) c = 0;
  const nif = first8 + c;
  if (!checkDigit(nif)) throw new Error('fixture NIF invalid');
  return nif;
}

export const COMPANY_A = nifFrom('50000001');   // range 5
export const COMPANY_B = nifFrom('51000002');   // range 5
export const COMPANY_C = nifFrom('51000003');
export const BODY_6 = nifFrom('60000004');      // public body, range 6
export const BODY_98 = nifFrom('98000005');
export const PERSON_2 = nifFrom('20000006');
export const PERSON_1 = nifFrom('10000007');
export const PERSON_3 = nifFrom('30000008');
export const SOLE_45 = nifFrom('45000009');
export const SOLE_8 = nifFrom('80000010');
export const ESTATE_70 = nifFrom('70000011');
// A 9-digit number that fails the check digit.
export const BAD_NIF = (() => { const ok = nifFrom('50000012'); return ok.slice(0, 8) + ((Number(ok[8]) + 1) % 10); })();

/** One contract as the file writes it; override what a test needs. */
export function contract(over = {}) {
  return {
    idcontrato: '1', Ano: 2025, precoContratual: 1000,
    adjudicante: `${BODY_6} - Município de Exemplo`,
    adjudicatarios: `${COMPANY_A} - Alfa Exemplo, Lda`,
    tipoprocedimento: 'Concurso público', tipoContrato: 'Aquisição de serviços',
    cpv: '79970000-4 - Serviços de publicação',
    dataCelebracaoContrato: '15/03/2025', dataPublicacao: '20/03/2025', dataDecisaoAdjudicacao: '10/03/2025',
    prazoExecucao: 365, localExecucao: 'Portugal, Lisboa, Lisboa', idprocedimento: 'P1',
    concorrentes: null, numAcordoQuadro: null, ProcedimentoCentralizado: 'Não', ContratEcologico: 'Não',
    objectoContrato: 'Serviços de publicação', descContrato: null,
    ...over
  };
}
