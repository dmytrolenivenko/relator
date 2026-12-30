/**
 * «Esquerda ou direita?» (plano-cofre-tres-partes.md step 5, owner 29-12-2026): a values test, not a vote game. Moved from the cofre's
 * «E tu?» (dossie/tools/cofre/painel.mjs), with one change the plan decided: parties are placed ONLY by the outside expert survey
 * (Chapel Hill Expert Survey 2024), never by our own reading of how each party would answer. Pure; tools/test/lado-rules.test.mjs.
 *
 * 18 everyday questions that never name a law or a party (9 economia, 9 sociedade). Each has 5 answers written from −2 (left) to +2
 * (right) in `o`, but SHOWN in a fixed mixed order (ORDER), so where an answer sits on screen says nothing about its side.
 * «Tanto faz» leaves the question out. Your place per axis = the mean of your answers, −1…+1.
 */

export type Axis = 'eco' | 'soc';
export interface LadoQuestion { ax: Axis; q: string; o: readonly [string, string, string, string, string] }

export const QUESTIONS: readonly LadoQuestion[] = [
  { ax: 'eco', q: 'O Estado tem mais 1000 € por pessoa para gastar.', o: ['Contrata médicos e professores e sobe salários no Estado.', 'Melhora os serviços públicos que já existem.', 'Metade nos serviços, metade a pagar dívida.', 'Baixa o IRS da classe média.', 'Baixa o IRS a todos e corta na despesa.'] },
  { ax: 'soc', q: 'Para haver menos assaltos num bairro, o que resulta mais?', o: ['Emprego, escola e casa: a polícia não é a resposta.', 'Mais apoio social e polícia de proximidade.', 'Polícia e apoio social em partes iguais.', 'Mais polícia na rua.', 'Polícia com mais poderes e penas mais duras.'] },
  { ax: 'eco', q: 'Uma empresa quer poder despedir com menos custos.', o: ['Não: devia ser mais difícil despedir do que é hoje.', 'Não: as regras de hoje estão bem.', 'Só em empresas pequenas ou em crise.', 'Sim, se o trabalhador receber uma boa indemnização.', 'Sim: quem contrata deve poder despedir.'] },
  { ax: 'soc', q: 'Imigrantes que vêm trabalhar para Portugal.', o: ['Portas abertas: quem vem trabalhar deve poder ficar.', 'Facilitar a entrada legal e legalizar quem já cá está.', 'Entra quem vier com contrato ou visto de trabalho.', 'Só pequenas quotas, onde faltam pessoas.', 'Travar a imigração e mandar embora quem está ilegal.'] },
  { ax: 'eco', q: 'Sobra dinheiro nas contas do Estado.', o: ['Sobe já salários e pensões.', 'Investe em casas, hospitais e escolas.', 'Uma parte investe, outra paga dívida.', 'Paga dívida.', 'Baixa impostos.'] },
  { ax: 'soc', q: 'Alguém rouba pela terceira vez.', o: ['Ajuda a sair da pobreza ou da droga, sem prisão.', 'Pena curta, com programa de reinserção.', 'A pena que a lei já prevê.', 'Pena mais pesada por ser reincidente.', 'Prisão longa, sem saídas antecipadas.'] },
  { ax: 'eco', q: 'Alguém herda 1 milhão de euros.', o: ['Imposto alto: ninguém deve herdar fortunas sem pagar.', 'Imposto moderado acima de um certo valor.', 'Só paga se não for para filhos ou cônjuge.', 'Sem imposto na família; os outros pagam pouco.', 'Nunca: esse dinheiro já pagou impostos.'] },
  { ax: 'soc', q: 'Uma pessoa com doença terminal quer morrer com ajuda médica.', o: ['A decisão é dela, e o SNS deve garantir.', 'Sim, com regras apertadas e vários médicos.', 'Primeiro cuidados paliativos para todos; depois logo se vê.', 'Não: dar cuidados paliativos, não a morte.', 'Nunca: um médico não deve ajudar a morrer.'] },
  { ax: 'eco', q: 'As rendas sobem 30% num ano.', o: ['Pôr um teto às rendas.', 'Muitas mais casas públicas a renda barata.', 'Apoio à renda para quem precisa.', 'Menos regras e impostos para construir.', 'Deixar o mercado funcionar: o preço acerta.'] },
  { ax: 'soc', q: 'Um imigrante vive cá há 5 anos, trabalha e paga impostos.', o: ['Já devia ser português, sem mais condições.', 'Deve poder pedir a nacionalidade.', 'Mais alguns anos e um teste de português.', 'Dez anos, teste de língua e de cultura.', 'Não: a nacionalidade não se ganha por anos de residência.'] },
  { ax: 'eco', q: 'Um hospital privado opera mais depressa, pago pelo Estado.', o: ['Não: o dinheiro do SNS é só para o SNS.', 'Só em último caso, enquanto o SNS não chega.', 'Sim, se ficar mais barato ao Estado.', 'Sim: o doente escolhe onde é operado.', 'O Estado paga um seguro e cada um escolhe o hospital.'] },
  { ax: 'soc', q: 'Um adulto fuma um charro em casa.', o: ['É lá com ele: a canábis devia ser legal e vendida.', 'É lá com ele: nem crime nem multa.', 'Não é crime, mas não se deve facilitar.', 'Devia pagar multa.', 'Devia voltar a ser crime.'] },
  { ax: 'eco', q: 'Uma família quer o filho numa escola privada.', o: ['Paga a família, e devia haver menos privadas.', 'Paga a família: o dinheiro público é da escola pública.', 'O Estado paga só onde não houver escola pública.', 'O Estado paga uma parte.', 'Cada família recebe um cheque para a escola que quiser.'] },
  { ax: 'soc', q: 'Prisão perpétua para os crimes mais graves?', o: ['Não, e as penas máximas já são longas demais.', 'Não: toda a pena tem de ter fim.', 'Não, mas a pena toda, sem saídas antes do fim.', 'Sim, nos casos mais graves, com revisão.', 'Sim, e sem revisão.'] },
  { ax: 'eco', q: 'A partir de 2035 deixam de se vender carros novos a gasolina e gasóleo.', o: ['Bem, e devia ser antes, com transportes públicos grátis.', 'Bem: é preciso para o clima.', 'Sim, mas com mais tempo e apoio a quem precisa.', 'Mal: deve escolher quem compra.', 'Mal: as regras do clima já foram longe demais.'] },
  { ax: 'soc', q: 'Educação sexual e temas LGBT nas aulas.', o: ['Para todos os alunos, desde a primária.', 'Fazem parte das aulas, adaptadas à idade.', 'Na escola, mas os pais podem dispensar o filho.', 'Só educação sexual básica; o resto é com os pais.', 'Ficam fora da escola: isso é com os pais.'] },
  { ax: 'eco', q: 'O Estado pode pedir dinheiro emprestado para investir?', o: ['Sim, também para subir salários e pensões.', 'Sim, para casas, transportes e hospitais.', 'Só um pouco, e com a dívida sempre a descer.', 'Não: primeiro equilibrar as contas.', 'Não: o Estado deve ter excedente e baixar impostos.'] },
  { ax: 'soc', q: 'Touradas.', o: ['Proibir.', 'Continuam, mas sem dinheiro público.', 'Cada município decide.', 'Manter como estão: são tradição.', 'Apoiar com dinheiro público: são cultura.'] }
];

/** The order the 5 answers are shown in: mixed, different per question, the same for everyone (index into `o`). */
export const ORDER: readonly number[][] = QUESTIONS.map((_, i) => [0, 1, 2, 3, 4]
  .map(k => [k, (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1] as const).sort((p, q) => p[1] - q[1]).map(p => p[0]));

/** An answer: 0…4 (index into `o`) or 'x' (Tanto faz). */
export type Answer = number | 'x';
/** 0…4 → −1…+1; Tanto faz / no answer → null. */
export const value = (a: Answer | undefined): number | null => (a === undefined || a === 'x' ? null : (a - 2) / 2);

/** Answers that count on one axis (not «Tanto faz»). */
export const answeredOn = (answers: Readonly<Record<number, Answer>>, ax: Axis): number => QUESTIONS.filter((q, i) => q.ax === ax && value(answers[i]) !== null).length;
/** Fewer answers than this on an axis: no place there («sem respostas suficientes»). */
export const MIN_ANSWERS = 3;
/** A stored answer is kept only if it is one this test can give (0…4 or «Tanto faz») for one of its questions. */
export function cleanAnswers(raw: unknown): Record<number, Answer> {
  const out: Record<number, Answer> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const i = Number(k);
    if (Number.isInteger(i) && i >= 0 && i < QUESTIONS.length && (v === 'x' || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 4))) out[i] = v as Answer;
  }
  return out;
}

/** Your place on one axis: the mean of your answers there, −1…+1; null when you answered none of its questions. */
export function axisOf(answers: Readonly<Record<number, Answer>>, ax: Axis): number | null {
  const v = QUESTIONS.map((q, i) => (q.ax === ax ? value(answers[i]) : null)).filter((x): x is number => x !== null);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}

/** −1…+1 → the words, for each axis on its own (never averaged: left on economia and right on sociedade is not «centro»). */
export function sideLabel(v: number): string {
  // Five bands, no «radical» (testers 30-12-2026: read as an insult when you pick the end answers).
  return v < -0.6 ? 'esquerda' : v < -0.2 ? 'centro-esquerda' : v <= 0.2 ? 'centro' : v <= 0.6 ? 'centro-direita' : 'direita';
}

/**
 * Chapel Hill Expert Survey 2024, Portugal (chesdata.eu, CHES_2024_final_v2.csv, country 12): [lrecon, galtan], 0 = esquerda … 10 = direita.
 * AD = PPD/PSD + CDS-PP weighted by seats. JPP is not in the survey, so it is not placed.
 */
export const CHES: Readonly<Record<string, readonly [number, number]>> = {
  AD: [6.74, 6.77], CH: [8.09, 9.64], IL: [8.09, 3.36], PS: [4.18, 2.82], L: [3.40, 1.33], PCP: [0.60, 3.50], BE: [1.27, 0.73], PAN: [3.40, 1.67]
};
/** A party's place on both axes, −1…+1, from the survey (0–10 → −1…+1). */
export const partyPlace = (u: string): { eco: number; soc: number } | null => {
  const c = CHES[u];
  return c ? { eco: (c[0] - 5) / 5, soc: (c[1] - 5) / 5 } : null;
};

export const RULE_LADO = 'Cada resposta vale de −1 (esquerda) a +1 (direita), e aparecem misturadas. «Tanto faz» não conta. O teu lugar em economia e em sociedade é a média das tuas respostas. Os partidos estão onde os põe um inquérito a especialistas universitários de vários países (Chapel Hill, 2024); o JPP não está nele.';
export const STORE_KEY = 'relator.lado.v1';
