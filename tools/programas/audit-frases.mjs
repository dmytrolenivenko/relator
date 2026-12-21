// SÓ AUDITORIA (audit-only). Não altera nenhum ficheiro de dados nem do jogo; escreve apenas em .tmp-programas/audit/.
// Reproduz todas as contagens de docs/frases-programas-auditoria-2026-12-18.md.
//   node tools/programas/audit-frases.mjs            → tabelas no terminal + .tmp-programas/audit/*.json
//   node tools/programas/audit-frases.mjs --pairs    → também escreve os pares candidatos a quase-duplicado (para leitura)
//   node tools/programas/audit-frases.mjs --exemplos → também escreve os exemplos do relatório (.tmp-programas/audit/exemplos.json)
//   node tools/programas/audit-frases.mjs --md       → também escreve as tabelas do relatório em markdown (.tmp-programas/audit/tabelas.md)
// As regras propostas aqui NÃO estão aplicadas: o dono decide depois.
// Lê: web/public/programas/defendem.json, web/public/programas/ideias-frases.json, tools/frozen/programas/*.json,
//     .tmp-programas/work/<P>/segments.json (texto da fonte, para reparar fragmentos; o IL não o tem),
//     tools/programas/audit-frases-duplicados.json (a leitura dos quase-duplicados).
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTINUES, listItemOpens, listPointsBack, LIST_POINTS_BACK, LIST_PRONOUN, needsParagraph, danglingEnd, pdfHyphen, runsOn, balanced, brokenWord, corpusOf, nameTest, namesOfAll } from './game-cards.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const read = p => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
const OUT = path.join(root, '.tmp-programas', 'audit');
const DECISIONS = path.join(here, 'audit-frases-duplicados.json');

const defendem = read('web/public/programas/defendem.json');
const ideias = read('web/public/programas/ideias-frases.json');
export const PARTIES = ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN', 'ADN'];
export const THEMES = defendem.themes.map(t => t.key ?? t);
const frozenDir = path.join(root, 'tools', 'frozen', 'programas');
const frozen = readdirSync(frozenDir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(path.join(frozenDir, f), 'utf8')));
const corpus = corpusOf(frozen);
const everyName = namesOfAll(frozen);
const inGame = new Set(ideias.pledges.map(p => p.id));
const playable = new Set(ideias.pledges.filter(p => p.play).map(p => p.id));

const words = s => s.trim().split(/\s+/).length;
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const letters = s => fold(s).replace(/[^a-z0-9]/g, '');

/* ---------------- Texto da fonte ---------------- */
const segs = {};
for (const p of PARTIES) {
  const f = path.join(root, '.tmp-programas', 'work', p, 'segments.json');
  segs[p] = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}
function sentencesOf(text) {
  const t = text.replace(/^[•▪●◦\-–—*→]\s*/u, '').replace(/\s+/g, ' ').trim();
  return t.split(/(?<=[.!?])\s+(?=[\p{Lu}«"“])|(?<=;)\s+/u).map(s => s.trim()).filter(Boolean);
}

/* ================= REGRAS ================= */

// R1 Texto partido pela extração do PDF (já é regra do jogo): palavra partida, parêntese/aspas por fechar, duas medidas coladas.
const r1 = q => !balanced(q) || pdfHyphen(q) || runsOn(q) || brokenWord(q, corpus);
const COMBINING = new Set(['pró', 'multi', 'micro', 'macro', 'neo', 'eco', 'bio', 'geo', 'tele', 'ciber', 'agro', 'hidro', 'extra', 'ultra', 'infra', 'supra', 'contra', 'mini', 'ibero', 'israelo', 'luso', 'semi', 'recém', 'sócio', 'étnico', 'científico', 'quasi', 'euro', 'afro', 'anglo', 'franco', 'hispano', 'greco', 'indo', 'sino', 'norte', 'sub', 'inter', 'ex', 'pré', 'pós', 'anti', 'vice', 'auto', 'co', 'não', 'timor']);
/** Junta a palavra que o PDF partiu («incita-mento», «espe- cializado») quando a palavra junta existe noutras frases. Não muda palavras: desfaz a quebra de linha. */
export function dehyphen(q) {
  return q.replace(/(\p{L}+)-\s?(\p{Ll}+)/gu, (m, a, b) => {
    if (COMBINING.has(a.toLowerCase())) return m;
    return (corpus.plain.get((a + b).toLowerCase()) ?? 0) > 0 || /\s/.test(m) ? a + b : m;
  });
}
const CLITIC = /^(?:o|a|os|as|se|lhe|lhes|me|te|nos|vos|lo|la|los|las|no|na|ia|á|ão)$/u;
/**
 * Compostos verdadeiros que o teste de palavra partida apanhava por engano (uma metade não é palavra portuguesa, ou o composto é raro),
 * lidos um a um nas frases que R1 tirava (2026-12-18, ao ligar a curadoria: «híbridos plug-in» deixava o PS sem frase sobre IRS).
 */
export const COMPOUNDS = new Set(('built-to cram-down front-office back-office info-exclusão cheques-formação know-how empresas-âncora start-up start-ups scale-up scale-ups ' +
  'spin-off spin-offs plug-in bem-estar higieno-sanitárias part-time porto-madrid corta-fogo vice-presidente decretos-lei peer-to to-peer público-privadas ' +
  'estudar-se intra-muros utilizador-pagador direção-geral intra-hospitalares teórico-prática infanto-juvenis fact-checking meteo-oceanográficos ' +
  'toneladas-quilómetros passageiros-quilómetros tram-train drug-checking coelho-bravo projeto-piloto terça-feira manterem-se in-ovo').split(' '));
/** Nível suave: depois de juntar as palavras partidas, um hífen que fica entre duas palavras reais («regulamentando-as», «Eco-Escolas», «toneladas-quilómetros») é um composto, não uma quebra. */
function softBroken(q) {
  const numbering = q.replace(/(^|\s)(?:[ivx]{1,4}|[a-z])\)/giu, '$1');   // «i) … ii)», «a) … b)»: numeração, não parêntese por fechar
  if (!balanced(numbering) || runsOn(q) || pdfHyphen(q)) return true;
  for (const t of q.match(/\p{L}{2,}-\p{L}{2,}/gu) ?? []) {
    const [a, b] = t.toLowerCase().split('-');
    if (CLITIC.test(b) || COMBINING.has(a) || COMPOUNDS.has(t.toLowerCase())) continue;
    if (/^\p{Lu}/u.test(t) && /-\p{Lu}/u.test(t)) continue;                // «Cávado-Ave», «Eco-Escolas»: nome próprio composto
    const isWord = w => (corpus.plain.get(w) ?? 0) >= 2;
    if (isWord(a) && isWord(b)) continue;
    if (brokenWord(t, corpus)) return true;
  }
  return false;
}
const r1Fixable = q => { const d = dehyphen(q); return !softBroken(d) ? d : null; };

// R2 Duplicado exato no mesmo partido (as mesmas letras, ignorando acentos, pontuação e hífens do PDF).
const norm = q => letters(q.replace(/(\p{Ll})-\s?(\p{Ll})/gu, '$1$2'));

// R3 Fragmento: começa a meio de uma lista, aponta para o parágrafo de trás, ou acaba cortado.
function fragmentKind(q) {
  const t = q.trim(), cont = CONTINUES.test(t);
  if (cont && !listItemOpens(t)) return 'meio-de-lista';
  if (needsParagraph(cont ? cap(t) : t)) return 'precisa-do-paragrafo';
  if (danglingEnd(t)) return 'cortada-no-fim';
  return null;
}
/** Nível suave: um item que acaba em «;» acabou (é o fim do item da lista), e «… do Estado» não é corte. */
const softEnd = q => q.trim().replace(/;\s*$/, '.').replace(/(\s\p{Lu}\p{Ll}+)$/u, '$1.');
/** Nível suave: «propõe a revisão…», «é fundamental reformar…» (o sujeito é o partido, que o jogo nunca mostra). */
const PROPOSER = /^(?:propõe(?:-se)?|propomos|defende|defendemos|queremos|pretende|pretendemos|precisamos de|é (?:essencial|fundamental|urgente|necessário|crucial|importante|prioritário)|será (?:essencial|fundamental|necessário|prioritário))\s+\p{L}/iu;
const softOpens = q => (isGerundItem(q.charAt(0).toLowerCase() + q.slice(1)) || PROPOSER.test(q.trim())) && !listPointsBack(q);
/** Nível suave: um possessivo depois da 3.ª palavra aponta, quase sempre, para algo da própria frase («taxar o lucro das empresas e não os seus trabalhadores»). */
const POSS = /(?<![\p{L}])(?:seus?|suas?)(?![\p{L}])/giu;
const lateOnlyPossessive = q => !LIST_POINTS_BACK.test(q) && LIST_PRONOUN.test(q) && !/-lhes?(?![\p{L}])/iu.test(q) && q.trim().split(/\s+/).slice(0, 3).every(w => !/^(?:seus?|suas?)$/iu.test(w.replace(/[^\p{L}]/gu, '')));
/** Nível suave: «revisão…», «conversão…», «apoio…», «reforço…» também abrem um item (nomes de ação que a regra do jogo não conhece). */
const ACTION_NOUN = /^(?:\p{Ll}{3,}(?:são|sões)|apoios?|reforço|combate|controlo|acesso|incentivos?|programas?|planos?|fim|regresso|recuperação)(?![\p{L}])/u;
function softListOpens(q) {
  let t = q.trim();
  if (lateOnlyPossessive(t)) t = t.replace(POSS, 'o');
  if (ACTION_NOUN.test(t) && !/^(?:não|são)\b/u.test(t)) t = t.replace(/^\p{L}+/u, 'aumento');
  return listItemOpens(t);
}
/** Item com gerúndio de ação («criando o Fundo…», «assegurando a proibição…»): lê-se como uma medida. */
const isGerundItem = q => /^\p{L}\p{L}+(?:ando|endo|indo|ondo)(?![\p{L}])/u.test(q.trim()) && !/^(?:sendo|incluindo|tendo|considerando|nomeando)\b/u.test(q.trim()) && !listPointsBack(q) && !danglingEnd(q);

// R5 Referência legal numerada: «Decreto-Lei n.º 163/2006», «artigo 13.º», «alínea b)».
export const LEGAL_REF = /(?:\b(?:Lei|Leis|Decretos?(?:[- ]Leis?)?|Decreto[- ]Regulamentar|Portaria|Despacho|Resolução(?: do Conselho de Ministros)?|Diretiva|Directiva|Regulamento(?: \((?:UE|CE)\))?)\s+(?:n\.?\s*[º°o]\.?\s*)?\d+(?:-[A-Z])?[\/\-]\d{2,4})|\b[Aa]rt(?:igo|\.)\s*\d+|\balínea\s+[a-z]\)|\bn\.?\s*[º°]\s*\d+(?:-[A-Z])?\/\d{2,4}/u;

// R6 Sigla sem explicação.
export const KNOWN_ACRONYMS = new Set(('SNS IRS IVA UE IA IRC IMI PIB IMT PSP RTP GNR ONU NATO TAP CP INEM PME PMEs IPSS OCDE EUA CGD CTT OMS BCE SMS TGV ONG ONGs IUC ADSE SNS24 CO2 H2 PISA SIDA VIH EU ' +
  'LGBT LGBTI LGBTQ LGBTQI LGBTQIA LGBTIQ LGBTIQA STEM STEAM TVDE IEFP ERASMUS INE EDP REN PJ SEF CPLP IVG PRR RSI TIC ' +
  'MW GW kW kWh kVA TWh ' +
  'AD PS CH IL L PCP BE PAN ADN PSD CDS CDS-PP JPP CHEGA LIVRE').split(' '));
/** Siglas que quem segue a área conhece: no nível suave não contam. */
export const SECTOR_ACRONYMS = new Set('AIMA USF ULS IAS SMN PMA IHRU IES FCT ICNF AICEP AT OE PPP DGS ACT PAC CGA APA CCDR CCDRs ERC ISP SIMPLEX BEI AL INFARMED IAPMEI ANACOM CPCJ ADSE PEPAC ERSE NEET IPDJ ETAR MCDT SAD ISV CRP AML AMP'.split(' '));
function unexplainedAcronyms(q) {
  const out = [];
  for (const m of q.matchAll(/(?<![\p{L}\d])([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9]{1,7}(?:-[A-Z]{1,4})?s?)(?![\p{L}\d])/gu)) {
    const a = m[1].replace(/s$/, '');
    if (KNOWN_ACRONYMS.has(a) || KNOWN_ACRONYMS.has(m[1])) continue;
    if (/^[IVXLC]+$/.test(a)) continue;                                        // numeração romana
    if (/^\p{Lu}{5,}$/u.test(a) && (a.match(/[AEIOUÁÉÍÓÚÃÕÂÊÔ]/gu)?.length ?? 0) >= 3) continue; // PALAVRA de título em maiúsculas
    if ((corpus.plain.get(a.toLowerCase()) ?? 0) >= 3) continue;               // «MAIS», «CENTRO DO»: palavras em maiúsculas de título
    if (a === 'IP') continue;                                                    // «I.P.», «ISS, IP»: instituto público
    if (/^(?:A|IC|IP|EN)\d+$/.test(a)) continue;                               // estradas
    if (/\(\s*$/.test(q.slice(0, m.index))) continue;                          // «… da Paisagem (AIGP)»: explicada
    out.push(m[1]);
  }
  return [...new Set(out)];
}

// R7 Jargão jurídico/burocrático: termos que descrevem a máquina do Estado e não o que muda na vida de alguém.
export const JARGON = [
  /\bregulament(?:ação|ar|o)\b/iu, /\befetiv(?:ar|ação)\b|\befectiv(?:ar|ação)\b/iu, /\boperacionaliz\p{L}*/iu, /\bimplementa(?:ção|r)\b/iu,
  /\bquadro (?:normativo|legal|regulamentar|jurídico)\b/iu, /\benquadramento (?:legal|jurídico|normativo)\b/iu, /\bregime jurídico\b/iu,
  /\btutela\b/iu, /\barticulação\b/iu, /\bdensifica\p{L}*/iu, /\btranspo(?:sição|r)\b/iu, /\bagiliza\p{L}*/iu, /\botimiza\p{L}*|\boptimiza\p{L}*/iu,
  /\bmecanismos?\b/iu, /\binstrumentos?\b/iu, /\bdiplomas?\b/iu, /\bnormativ\p{L}*/iu, /\bestatut(?:o|ário)\b/iu, /\bcompetências\b/iu,
  /\bprocediment\p{L}*/iu, /\bin(?:ter)?operabilidade\b/iu, /\bgovernança\b|\bgovernação\b/iu, /\bsinergias?\b/iu,
  /\bplataforma\b/iu, /\bestratégia nacional\b/iu, /\bplano (?:nacional|estratégico|de ação)\b/iu, /\bsistemas? de informação\b/iu,
  /\bentidades?\b/iu, /\borganismos?\b/iu, /\bdecreto\b/iu, /\baltera(?:ção|ções) legislativas?\b/iu
];
const jargonHits = q => JARGON.filter(r => r.test(q)).length;

// R8 Promessa vaga: só promete estudar, avaliar, ponderar ou debater.
export const HEDGE = /^(?:(?:\p{L}+\s+){0,4})?(?:avaliar|estudar|ponderar|refletir|reflectir|analisar|equacionar|debater|discutir|considerar|repensar|promover (?:o|um) debate|promover (?:a|uma) reflexão|empreender uma reflexão|iniciar (?:o|um) debate|abrir (?:o|um) debate)\b|\bdeve(?:rá)? (?:estudar-se|ponderar-se|equacionar-se|avaliar-se)|\bpoderá ponderar-se|\bavaliar a (?:possibilidade|viabilidade)|\bestudar a (?:possibilidade|viabilidade)/iu;

// R9 Quase-duplicado: o código propõe pares (palavras de conteúdo partilhadas); a leitura confirma (audit-frases-duplicados.json).
const STOP = new Set(fold('a o as os um uma uns umas de do da dos das em no na nos nas e ou com para por que ao aos à às pelo pela pelos pelas sobre entre como se mais menos não num numa até sem sob ser seja bem tal seu sua seus suas este esta estes estas esse essa isso isto todos todas todo toda também ainda nomeadamente designadamente através forma garantir assegurar promover criar reforçar desenvolver apoiar implementar').split(' '));
const stems = q => [...new Set(fold(q.replace(/(\p{Ll})-\s?(\p{Ll})/gu, '$1$2')).match(/[a-z0-9€%]+/g)?.filter(w => w.length >= 4 && !STOP.has(w)).map(w => (/^\d/.test(w) ? w : w.slice(0, 6))) ?? [])];
function overlap(a, b) { const A = new Set(a), B = new Set(b); let i = 0; for (const x of A) if (B.has(x)) i++; return { j: i / (A.size + B.size - i || 1), c: i / (Math.min(A.size, B.size) || 1), i }; }
/** «A mais concreta»: valores com unidade pesam 3, outros números 1, cada palavra de conteúdo 0,2; desempata a mais curta. */
export const concreteness = q => 3 * (q.match(/\d+(?:[.,]\d+)?\s*(?:%|€|euros?|milhões|mil|anos?|dias?|horas?|meses|semanas)/giu)?.length ?? 0) + (q.match(/\d+/g)?.length ?? 0) + stems(q).length * 0.2 - words(q) * 0.02;

/* ================= NÍVEIS ================= */
export const TIERS = {
  /** O que se pediria a um cartão de jogo. */
  estrito: { minW: 8, maxW: 35, gerund: false, legalRest: Infinity, acr: 1, sector: false, jargon: 3, hedge: true, fixR1: false },
  /** Recomendado: só sai o que não se percebe; o que se pode reparar repara-se. */
  suave: { minW: 5, maxW: 45, gerund: true, legalRest: 10, acr: 2, sector: true, jargon: 3, hedge: false, fixR1: true }
};

/** Reparação pela fonte: a frase inteira do segmento que contém o fragmento, ou a introdução «…:» + o item. */
function repairOf(e) {
  const S = segs[e.p]; if (!S) return null;
  const key = norm(e.q); if (key.length < 12) return null;
  for (const s of S) {
    if (Math.abs((s.page ?? 0) - e.g) > 1 || !norm(s.text).includes(key)) continue;
    for (const sent of sentencesOf(s.text)) {
      if (/^\p{Lu}{3,}\s+\p{Lu}{3,}/u.test(sent)) continue;  // título colado («MAIS RENDIMENTOS Salário…»)
      if (norm(sent).includes(key) && norm(sent).length > key.length + 8 && !fragmentKind(sent) && words(sent) <= 45 && !r1(sent)) return { how: 'frase-inteira', text: sent };
    }
    if (s.lead) {
      const ls = sentencesOf(s.lead), truncated = s.lead.startsWith('…') && ls.length === 1;
      const lead = ls.at(-1)?.replace(/^(?:[ivxlc]+|\d+(?:\.\d+)*|[a-z])[).]\s+/iu, '');  // «iii) Aumentar…:» → «Aumentar…:»
      if (lead && !truncated && /:\s*$/.test(lead) && words(lead) <= 16 && !/^(?:O que|Que|Para|Com|Assim|Nomeadamente|Designadamente|Entre|Como)\b/iu.test(lead) && !fragmentKind(cap(lead.replace(/,?\s*(?:nomeadamente|designadamente)?\s*:\s*$/u, '.')))) {
        const joined = `${lead} ${s.text.replace(/^[•▪●◦\-–—*→]\s*/u, '').trim()}`;
        if (words(joined) <= 45 && !r1(joined)) return { how: 'introducao+item', text: joined };
      }
    }
  }
  return null;
}

const decisions = existsSync(DECISIONS) ? JSON.parse(readFileSync(DECISIONS, 'utf8')) : { groups: [] };

function judge(e, tier, dupOf) {
  const T = TIERS[tier], hits = {}, fixes = {};
  let q = e.q;
  if (r1(q)) { const d = r1Fixable(q); if (T.fixR1 && d) { fixes.R1 = d; q = d; } else hits.R1 = true; }
  if (dupOf) hits.R2 = dupOf;
  const fk = fragmentKind(q);
  if (fk) {
    const rep = repairOf(e);
    if (rep) fixes.R3 = rep;
    else if (T.gerund && fk !== 'cortada-no-fim' && softOpens(q) && !danglingEnd(softEnd(q))) fixes.R3 = { how: 'gerundio/propõe', text: q };
    else if (T.gerund && fk === 'meio-de-lista' && softListOpens(q) && !danglingEnd(softEnd(q))) fixes.R3 = { how: 'item-de-lista', text: q };
    else if (T.gerund && fk === 'cortada-no-fim' && !fragmentKind(softEnd(q))) fixes.R3 = { how: 'fim-de-item', text: q };
    else hits.R3 = fk;
  }
  const qq = fixes.R3?.text ?? q, n = words(qq);
  if (n < T.minW || n > T.maxW) hits.R4 = n < T.minW ? 'curta' : 'longa';
  if (LEGAL_REF.test(qq)) {
    const rest = words(qq.replace(new RegExp(LEGAL_REF.source, 'gu'), ' ').replace(/,?\s*de \d{1,2} de \p{L}+(?: de \d{4})?/gu, ' ').replace(/\s+/g, ' ').trim());
    if (rest < T.legalRest) hits.R5 = qq.match(LEGAL_REF)[0];
  }
  const ua = unexplainedAcronyms(qq).filter(a => !T.sector || !SECTOR_ACRONYMS.has(a.replace(/s$/, '')));
  if (ua.length >= T.acr || (tier === 'suave' && ua.length === 1 && n < 10)) hits.R6 = ua.join(' ');
  else if (ua.length) fixes.R6 = ua.join(' ');
  const jh = jargonHits(qq); if (jh >= T.jargon) hits.R7 = jh;
  if (HEDGE.test(qq.trim())) { if (T.hedge) hits.R8 = 'so-estudar'; else fixes.R8 = 'estuda'; }
  return { hits, fixes, shown: qq };
}

/* ================= APLICAR ================= */
export const RULES = [
  ['R1', 'Texto partido pelo PDF'],
  ['R2', 'Duplicado exato'],
  ['R3', 'Fragmento'],
  ['R4', 'Comprimento'],
  ['R5', 'Referência legal numerada'],
  ['R6', 'Sigla sem explicação'],
  ['R7', 'Jargão'],
  ['R8', 'Só estudar / avaliar'],
  ['R9', 'Quase-duplicado (lido)']
];
const RULE_IDS = RULES.map(r => r[0]);

export const results = [];
export const candidatePairs = [];
for (const p of PARTIES) {
  const fj = frozen.find(j => j.party === p);
  const named = nameTest({ code: p, name: fj?.name, parties: fj?.parties, alsoNamed: everyName });
  const seen = new Map(), mine = defendem.entries.filter(e => e.p === p);
  // Duplicado exato: fica a cópia mais limpa (sem palavra partida, com maiúscula inicial); empate: a primeira no programa.
  const clean = e => (r1(e.q) ? 0 : 2) + (CONTINUES.test(e.q.trim()) ? 0 : 1);
  for (const e of mine) { const k = norm(e.q), cur = seen.get(k); if (!cur || clean(e) > clean(cur)) seen.set(k, e); }
  for (const e of mine) {
    const k = norm(e.q), best = seen.get(k), dupOf = best !== e ? best.i : null;
    const res = { id: e.i, p, t: e.t, a: e.a ?? [], g: e.g, q: e.q, words: words(e.q), inGame: inGame.has(e.i), play: playable.has(e.i), named: named.test(e.q), jargon: jargonHits(e.q) };
    for (const tier of Object.keys(TIERS)) { const j = judge(e, tier, dupOf); j.first = RULE_IDS.find(r => j.hits[r]) ?? null; res[tier] = j; }
    results.push(res);
  }
  const list = mine.filter(e => !results.find(r => r.id === e.i).estrito.hits.R2).map(e => ({ e, s: stems(e.q) }));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (a.s.length < 3 || b.s.length < 3) continue;
    const m = overlap(a.s, b.s);
    // 1.º critério: palavras muito parecidas. 2.º: o mesmo tópico (a) e ≥ 30 % das palavras de conteúdo (paráfrases).
    const sameTopic = (a.e.a ?? []).some(x => (b.e.a ?? []).includes(x));
    const crit = m.j >= 0.45 || (m.c >= 0.75 && m.i >= 4) ? 1 : sameTopic && m.j >= 0.3 && m.i >= 3 ? 2 : 0;
    if (crit) candidatePairs.push({ p, crit, a: a.e.i, b: b.e.i, j: +m.j.toFixed(2), c: +m.c.toFixed(2), qa: a.e.q, qb: b.e.q, ka: +concreteness(a.e.q).toFixed(2), kb: +concreteness(b.e.q).toFixed(2) });
  }
}
export const byId = new Map(results.map(r => [r.id, r]));

/** R9 depois das outras: em cada grupo lido fica a mais concreta das que passam as regras R1–R8 nesse nível (empate: a primeira no programa). */
export const groupKeep = {};
for (const tier of Object.keys(TIERS)) {
  groupKeep[tier] = [];
  for (const g of decisions.groups ?? []) {
    const rows = g.ids.map(id => byId.get(id)).filter(Boolean);
    if (rows.length !== g.ids.length) throw new Error('id em falta: ' + g.ids.join(','));
    const ok = rows.filter(r => !RULE_IDS.slice(0, 8).some(id => r[tier].hits[id]));
    const pool = ok.length ? ok : rows;
    const score = r => concreteness(r[tier].shown) + (CONTINUES.test(r[tier].shown.trim()) ? 0 : 1); // frase inteira (com maiúscula) vale +1
    const keep = pool.reduce((a, b) => (score(b) > score(a) + 1e-9 ? b : a));
    for (const r of rows) if (r !== keep) { r[tier].hits.R9 = keep.id; r[tier].first ??= 'R9'; }
    groupKeep[tier].push({ p: g.p, keep: keep.id, drop: rows.filter(r => r !== keep).map(r => r.id) });
  }
}

/* ================= CONTAGENS ================= */
const out = (r, tier, rule) => !!r[tier].hits[rule];
export const final = (r, tier) => !RULE_IDS.some(id => out(r, tier, id));
const rowsOf = p => (p === 'TOTAL' ? results : results.filter(r => r.p === p));
function cascade(rows, tier) { const left = [rows.length]; let alive = rows; for (const id of RULE_IDS) { alive = alive.filter(r => !out(r, tier, id)); left.push(alive.length); } return left; }
export const tables = {};
for (const tier of Object.keys(TIERS)) {
  const cas = {}, alone = {}, repaired = {}, theme = {}, game = {}, thin = [];
  for (const p of [...PARTIES, 'TOTAL']) {
    const rows = rowsOf(p), c = cascade(rows, tier);
    cas[p] = Object.fromEntries([['total', c[0]], ...RULE_IDS.map((id, i) => [id, c[i + 1]]), ['% fica', Math.round(100 * c.at(-1) / c[0])]]);
    alone[p] = Object.fromEntries(RULE_IDS.map(id => [id, rows.filter(r => out(r, tier, id)).length]));
    const kept = rows.filter(r => final(r, tier));
    repaired[p] = { 'R1 palavra junta': kept.filter(r => r[tier].fixes.R1).length, 'R3 frase inteira': kept.filter(r => r[tier].fixes.R3?.how === 'frase-inteira').length, 'R3 introdução+item': kept.filter(r => r[tier].fixes.R3?.how === 'introducao+item').length, 'R3 gerúndio/propõe': kept.filter(r => r[tier].fixes.R3?.how === 'gerundio/propõe').length, 'R3 fim de item': kept.filter(r => r[tier].fixes.R3?.how === 'fim-de-item').length, 'R3 item de lista': kept.filter(r => r[tier].fixes.R3?.how === 'item-de-lista').length, 'R6 glossário': kept.filter(r => r[tier].fixes.R6).length, 'R8 etiqueta': kept.filter(r => r[tier].fixes.R8).length };
    game[p] = { 'no jogo hoje': rows.filter(r => r.inGame).length, 'jogáveis hoje': rows.filter(r => r.play).length, 'no jogo e ficam': rows.filter(r => r.inGame && final(r, tier)).length, 'jogáveis e ficam': rows.filter(r => r.play && final(r, tier)).length, 'ficam (todas)': kept.length };
  }
  for (const th of THEMES) {
    theme[th] = {};
    for (const p of PARTIES) {
      const rows = results.filter(r => r.p === p && r.t.includes(th)), f = rows.filter(r => final(r, tier)).length;
      theme[th][p] = `${rows.length}→${f}`;
      if (rows.length >= 5 && (f < 6 || f / rows.length < 0.5)) { const why = {}; for (const r of rows) if (!final(r, tier)) why[r[tier].first] = (why[r[tier].first] ?? 0) + 1; thin.push({ p, th, total: rows.length, final: f, why }); }
    }
  }
  tables[tier] = { cascade: cas, alone, repaired, theme, thin, game };
}
// Tópicos (a): células finas por partido × tópico.
export const topicThin = {};
for (const tier of Object.keys(TIERS)) {
  const cells = new Map();
  for (const r of results) for (const a of r.a) { const k = `${r.p}|${a}`; const c = cells.get(k) ?? { total: 0, final: 0 }; c.total++; if (final(r, tier)) c.final++; cells.set(k, c); }
  topicThin[tier] = [...cells].filter(([, c]) => c.total >= 4 && c.final / c.total < 0.5).map(([k, c]) => ({ cell: k, ...c })).sort((a, b) => a.final / a.total - b.final / b.total);
  topicThin[tier + 'Cells'] = cells.size;
}
export const dupSummary = {};
for (const p of PARTIES) {
  const rows = rowsOf(p), groups = (decisions.groups ?? []).filter(g => g.p === p);
  dupSummary[p] = { frases: rows.length, 'duplicados exatos (sai)': rows.filter(r => r.estrito.hits.R2).length, 'pares candidatos (código)': candidatePairs.filter(c => c.p === p).length, 'grupos confirmados (leitura)': groups.length, 'quase-duplicados (sai)': groups.reduce((a, g) => a + g.ids.length - 1, 0), 'contradições (fica, o dono decide)': (decisions.conflicts ?? []).filter(c => c.p === p).length };
}

mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, 'resultados.json'), JSON.stringify(results, null, 1));
writeFileSync(path.join(OUT, 'tabelas.json'), JSON.stringify({ tables, topicThin, dupSummary, groupKeep }, null, 1));
if (process.argv.includes('--pairs')) writeFileSync(path.join(OUT, 'pares-candidatos.json'), JSON.stringify(candidatePairs, null, 1));

/* ================= EXEMPLOS (10 ficam + 10 saem por regra, nível suave; amostra fixa: de N em N pela ordem do ficheiro) ================= */
const pick = (arr, k = 10) => { if (arr.length <= k) return arr; const step = arr.length / k; return Array.from({ length: k }, (_, i) => arr[Math.floor(i * step)]); };
const md = s => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const line = (r, extra = '') => `| ${r.p} | ${md(r.q)}${extra ? ' | ' + md(extra) : ''} |`;
const lineShown = (r, tier, extra = '') => line(r, (r[tier].shown !== r.q ? 'texto mostrado: «' + r[tier].shown + '» ' : '') + extra);
export function examples(tier = 'suave') {
  const S = r => r[tier], out = {};
  const ex = id => results.filter(r => S(r).hits[id]);
  out.R1 = { sai: pick(ex('R1')).map(r => line(r)), fica: pick(results.filter(r => S(r).fixes.R1 && final(r, tier))).map(r => line(r, S(r).fixes.R1)) };
  out.R2 = { sai: pick(ex('R2')).map(r => line(r, 'igual a ' + S(r).hits.R2)), fica: pick(ex('R2')).map(r => line(byId.get(S(r).hits.R2))) };
  out.R3 = { sai: pick(ex('R3')).map(r => line(r, S(r).hits.R3)), fica: pick(results.filter(r => S(r).fixes.R3 && final(r, tier))).map(r => line(r, S(r).fixes.R3.how + (S(r).fixes.R3.text !== r.q ? ': ' + S(r).fixes.R3.text : ''))) };
  out.R4 = { sai: pick(ex('R4')).map(r => line(r, `${words(S(r).shown)} palavras`)), fica: pick(results.filter(r => final(r, tier) && (words(S(r).shown) <= TIERS[tier].minW + 1 || words(S(r).shown) >= TIERS[tier].maxW - 3))).map(r => line(r, `${words(S(r).shown)} palavras`)) };
  out.R5 = { sai: pick(ex('R5').concat(results.filter(r => r.estrito.hits.R5 && !S(r).hits.R5))).map(r => lineShown(r, tier, S(r).hits.R5 ? S(r).hits.R5 : '(sai só no estrito)')), fica: pick(results.filter(r => final(r, tier) && LEGAL_REF.test(S(r).shown))).map(r => lineShown(r, tier, S(r).shown.match(LEGAL_REF)[0])) };
  out.R6 = { sai: pick(ex('R6')).map(r => line(r, S(r).hits.R6)), fica: pick(results.filter(r => final(r, tier) && S(r).fixes.R6)).map(r => line(r, 'glossário: ' + S(r).fixes.R6)) };
  out.R7 = { sai: pick(ex('R7').concat(results.filter(r => r.estrito.hits.R7 && !S(r).hits.R7)).slice(0, 10)).map(r => line(r, `${jargonHits(S(r).shown)} termos${S(r).hits.R7 ? '' : ' (sai só no estrito)'}`)), fica: pick(results.filter(r => final(r, tier) && jargonHits(S(r).shown) === 2)).map(r => line(r, '2 termos')) };
  out.R8 = { sai: pick(results.filter(r => r.estrito.hits.R8)).map(r => line(r, 'sai no estrito; no suave fica com etiqueta «estuda»')), fica: pick(results.filter(r => final(r, tier) && /^(?:Avaliar|Estudar|Rever|Analisar)/u.test(r.q) && !HEDGE.test(r.q))).map(r => line(r)) };
  out.R9 = { grupos: pick(groupKeep[tier], 10).map(g => `| ${g.p} | **fica:** ${md(byId.get(g.keep)[tier].shown)} | **sai:** ${g.drop.map(id => md(byId.get(id).q)).join(' ‖ ')} |`) };
  return out;
}
if (process.argv.includes('--exemplos')) writeFileSync(path.join(OUT, 'exemplos.json'), JSON.stringify(examples(), null, 1));

/* ================= MARKDOWN (as tabelas do relatório, tal como estão no docs/) ================= */
const mdTable = (obj, first = '') => { const rows = Object.entries(obj), cols = Object.keys(rows[0][1]); return [`| ${first} | ${cols.join(' | ')} |`, `|---|${cols.map(() => '---:').join('|')}|`, ...rows.map(([k, v]) => `| ${k} | ${cols.map(c => v[c]).join(' | ')} |`)].join('\n'); };
export function markdown() {
  const out = [];
  for (const tier of Object.keys(TIERS)) {
    const T = tables[tier];
    out.push(`### Nível ${tier}\n\n**Cascata** (frases que ficam depois de cada regra, por esta ordem):\n\n${mdTable(T.cascade, 'Partido')}\n\n**Cada regra sozinha** (quantas exclui, sem contar a ordem):\n\n${mdTable(T.alone, 'Partido')}\n\n**Reparadas ou etiquetadas** (ficam):\n\n${mdTable(T.repaired, 'Partido')}\n\n**Jogos** (ideias-frases.json):\n\n${mdTable(T.game, 'Partido')}\n\n**Por tema** (total → final):\n\n${mdTable(T.theme, 'Tema')}\n\n**Células finas** (tema com ≥ 5 frases que fica com < 6 ou perde mais de metade): ${T.thin.length ? '\n\n' + T.thin.map(x => `- ${x.p} · ${x.th}: ${x.total} → ${x.final} (${Object.entries(x.why).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', ')})`).join('\n') : 'nenhuma.'}\n\n**Tópicos finos** (≥ 4 frases, ficam < 50 %): ${topicThin[tier].length} de ${topicThin[tier + 'Cells']}${tier === 'suave' ? ': ' + topicThin[tier].map(x => `${x.cell.replace('|', ' · ')} ${x.total} → ${x.final}`).join('; ') : ''}.\n`);
  }
  out.push(`### Duplicados\n\n${mdTable(dupSummary, 'Partido')}\n`);
  return out.join('\n');
}
if (process.argv.includes('--md')) writeFileSync(path.join(OUT, 'tabelas.md'), markdown());

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const tier of Object.keys(TIERS)) {
    const T = tables[tier];
    console.log(`\n===== NÍVEL ${tier.toUpperCase()} =====`);
    console.log('Cascata (ficam após cada regra):'); console.table(T.cascade);
    console.log('Cada regra sozinha (exclui):'); console.table(T.alone);
    console.log('Reparadas ou etiquetadas (ficam):'); console.table(T.repaired);
    console.log('Jogo:'); console.table(T.game);
    console.log('Por tema (total→final):'); console.table(T.theme);
    console.log('Células finas (tema):'); for (const x of T.thin) console.log(`  ${x.p} ${x.th}: ${x.total}→${x.final} ${JSON.stringify(x.why)}`);
    console.log(`Células finas (tópico, ≥4 frases e < 50 % ficam): ${topicThin[tier].length} de ${topicThin[tier + 'Cells']}`);
  }
  console.log('\nDuplicados:'); console.table(dupSummary);
}
