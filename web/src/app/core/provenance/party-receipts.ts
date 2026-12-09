import { Party, SourceRef } from '../models/party.models';
import { ReceiptItem } from './provenance.service';
import { dateNum } from '../format';

/** Official pages where a reader can see the same values with their own eyes. */
export const DEPUTIES_LIST_URL = 'https://www.parlamento.pt/DeputadoGP/Paginas/Deputadoslista.aspx';
export const GROUPS_URL = 'https://www.parlamento.pt/DeputadoGP/Paginas/GruposParlamentaresI.aspx';
export const REGISTER_URL = 'https://www.tribunalconstitucional.pt/tc/partidos.html';
export const BIO_URL = 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=';

/** "1975-02-17" → "17-02-1975", the way the Tribunal Constitucional prints it. */
export const registerDate = (iso: string): string => dateNum(iso);

/** The acronym has no Fact of its own: it comes from the same row, of the same file, as the name. */
function codeSrc(p: Party): SourceRef {
  return { source: p.name.src.source, field: p.inParliament ? 'GruposParlamentares[].sigla' : 'sigla' };
}

/** Everything shown on a party card, each value with its own source. */
export function partyCardItems(p: Party): ReceiptItem[] {
  const identityUrl = p.inParliament ? GROUPS_URL : REGISTER_URL;
  const items: ReceiptItem[] = [
    { label: 'Nome', value: p.name.value, src: p.name.src, verifyUrl: identityUrl },
    { label: 'Sigla', value: p.code, src: codeSrc(p), verifyUrl: identityUrl }
  ];

  if (p.officialName && p.officialName.value !== p.name.value) {
    items.push({ label: 'Nome no registo do Tribunal Constitucional', value: p.officialName.value, src: p.officialName.src, verifyUrl: REGISTER_URL });
  }
  if (p.registerCode && p.registerCode.value !== p.code) {
    items.push({ label: 'Sigla no registo do Tribunal Constitucional', value: p.registerCode.value, src: p.registerCode.src, verifyUrl: REGISTER_URL });
  }
  if (p.logo) {
    items.push({
      label: 'Símbolo', src: p.logo.src, verifyUrl: p.logo.sourceUrl,
      value: `Imagem do registo, sem alterações\nOrigem: ${p.logo.sourceUrl}\nSHA-256: ${p.logo.sha256}`
    });
  }
  if (p.inParliament) {
    items.push({ label: 'Lugares contados', value: String(p.seats.value), src: p.seats.src, verifyUrl: GROUPS_URL });
  } else {
    items.push({ label: 'Na lista de grupos parlamentares do Parlamento', value: 'Não consta', src: p.seats.src, verifyUrl: GROUPS_URL });
  }
  if (p.registeredOn) {
    items.push({ label: 'Data de inscrição no Tribunal Constitucional', value: registerDate(p.registeredOn.value), src: p.registeredOn.src, verifyUrl: REGISTER_URL });
  }
  if (p.registerNote) {
    items.push({ label: 'Nota no registo', value: p.registerNote.value, src: p.registerNote.src, verifyUrl: REGISTER_URL });
  }
  return items;
}
