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
  { ax: 'eco', q: 'O Estado tem mais 1000 € por pessoa para gastar.', o: ['Contrata médicos e professores e sobe salários no Estado.', 'Melhora os serviços públicos que já existem.', 'Paga dívida.', 'Baixa o IRS da classe média.', 'Baixa o IRS a todos e corta na despesa.'] },
  { ax: 'soc', q: 'Para haver menos assaltos num bairro, o que resulta mais?', o: ['Emprego, escola e casas dignas: o resto vem por si.', 'Mais apoio social e polícia de proximidade.', 'Polícia e apoio social em partes iguais.', 'Mais polícia na rua.', 'Polícia com mais poderes e penas mais duras.'] },
  { ax: 'eco', q: 'Uma empresa quer poder despedir com menos custos.', o: ['Não: devia ser mais difícil despedir do que é hoje.', 'Não: as regras de hoje estão bem.', 'Só em empresas pequenas ou em crise.', 'Sim, se o trabalhador receber uma boa indemnização.', 'Sim: quem contrata deve poder despedir.'] },
  { ax: 'soc', q: 'Portugal precisa de gente para trabalhar.', o: ['Portas abertas: quem vem trabalhar deve poder ficar.', 'Facilitar a entrada legal e legalizar quem já cá está.', 'Entra quem vier com contrato ou visto de trabalho.', 'Só pequenas quotas, onde faltam pessoas.', 'Travar a imigração e mandar embora quem está ilegal.'] },
  { ax: 'eco', q: 'Sobra dinheiro nas contas do Estado.', o: ['Sobe já salários e pensões.', 'Investe em casas, hospitais e escolas.', 'Uma parte investe, outra paga dívida.', 'Paga dívida.', 'Baixa impostos.'] },
  { ax: 'soc', q: 'Alguém rouba pela terceira vez.', o: ['Ajuda a sair da pobreza ou da droga, sem prisão.', 'Pena curta, com programa de reinserção.', 'A pena que a lei já prevê.', 'Pena mais pesada por ser reincidente.', 'Prisão longa, sem saídas antecipadas.'] },
  { ax: 'eco', q: 'Alguém herda 1 milhão de euros.', o: ['Imposto alto: ninguém deve herdar fortunas sem pagar.', 'Imposto moderado acima de um certo valor.', 'Só paga se não for para filhos ou cônjuge.', 'Sem imposto na família; os outros pagam pouco.', 'Nunca: esse dinheiro já pagou impostos.'] },
  { ax: 'soc', q: 'Uma pessoa com doença terminal quer morrer com ajuda médica.', o: ['A decisão é dela, e o SNS deve garantir.', 'Sim, com regras apertadas e vários médicos.', 'Primeiro cuidados paliativos para todos; depois logo se vê.', 'Não: dar cuidados paliativos, não a morte.', 'Nunca: a vida é sagrada.'] },
  { ax: 'eco', q: 'As rendas sobem 30% num ano.', o: ['Pôr um teto às rendas.', 'Muitas mais casas públicas a renda barata.', 'Apoio à renda para quem precisa.', 'Menos regras e impostos para construir.', 'Deixar o mercado funcionar: o preço acerta.'] },
  { ax: 'soc', q: 'Um imigrante vive cá há 5 anos, trabalha e paga impostos.', o: ['Já devia ser português, sem mais condições.', 'Deve poder pedir a nacionalidade.', 'Mais alguns anos e um teste de português.', 'Dez anos, teste de língua e de cultura.', 'Ser português é só para filhos de portugueses.'] },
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

/** Your place on one axis: the mean of your answers there, −1…+1; null when you answered none of its questions. */
export function axisOf(answers: Readonly<Record<number, Answer>>, ax: Axis): number | null {
  const v = QUESTIONS.map((q, i) => (q.ax === ax ? value(answers[i]) : null)).filter((x): x is number => x !== null);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null;
}

/** −1…+1 → the words; the bands are the same for you and for every party. */
export function sideLabel(v: number): string {
  return v < -0.8 ? 'esquerda radical' : v < -0.55 ? 'esquerda' : v < -0.15 ? 'centro-esquerda' : v <= 0.15 ? 'centro' : v <= 0.55 ? 'centro-direita' : v <= 0.8 ? 'direita' : 'direita radical';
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

export const RULE_LADO = '18 perguntas do dia a dia, 9 sobre economia e 9 sobre sociedade, sem leis nem partidos. Cada resposta vale de −1 (esquerda) a +1 (direita); as respostas aparecem misturadas, para a posição no ecrã não dizer o lado. «Tanto faz» não conta. O teu lugar em cada eixo é a média das tuas respostas. Os partidos são colocados só pelo inquérito a especialistas Chapel Hill 2024 (economia: lrecon; sociedade: galtan; 0–10 passa a −1…+1; AD = PSD e CDS-PP pesados pelos deputados); o JPP não está no inquérito. Não é uma recomendação de voto.';
export const STORE_KEY = 'relator.lado.v1';
