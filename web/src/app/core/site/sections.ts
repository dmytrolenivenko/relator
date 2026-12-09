/**
 * The data sections of the site and their screens, in menu order. One list feeds the header menu, the card strip on top
 * of every screen of a section (SectionNavComponent) and the section's own landing page (/parlamento, /financas), so a screen
 * is named and described the same way everywhere.
 */
export type SectionKey = 'parlamento' | 'financas' | 'influencia';

export interface Screen {
  /** The first segment of the screen's address ("votacoes"); also the key the strip marks. */
  key: string;
  label: string;
  link: string;
  /** One short line under the name on the strip. */
  note: string;
  /** One short line at the foot of its card on the landing page (about 40 characters, so it stays one line). */
  about: string;
  /** The question the screen answers, and what a reader does with the answer: the landing cards of Influência and Finanças lead with them. */
  ask?: string;
  use?: string;
  /** Detail pages that belong to this screen (a party under Partidos): the strip shows there with this screen lit, and so does the menu. */
  details?: string[];
  /** First address segments, besides `key`, that light this screen up (a company page lights Contratos). */
  segments?: string[];
}

export interface Section {
  key: SectionKey;
  label: string;
  hub: string;
  /**
   * The section's own colour, on its navigation (the strip of symbols, a faint band behind the strip, the landing cards) and, as
   * `amount`, on its bars that only say how much (docs/design.md §4.5). Greyed on purpose so it recalls no theme and no party.
   * Never the site's green, which means "you can click this".
   */
  tint: string;
  /** The colour of an amount bar on this section's pages (--amount on <main>): the tint, or a lighter shade of it where the tint
   *  would sit too close to a grey the section's charts already use. */
  amount: string;
  band: string;
  screens: Screen[];
  /** A page of the section that is not a screen (Seguidos): a small link beside the strip; it lights the menu, not a card. */
  extra?: { label: string; link: string; key: string };
}

export const SECTIONS: Record<SectionKey, Section> = {
  parlamento: {
    key: 'parlamento', label: 'Parlamento', hub: '/parlamento', tint: '#87673C', band: '#F8F5EF', amount: '#87673C',
    screens: [
      { key: 'partidos', label: 'Partidos', link: '/partidos', details: ['partido'], note: 'Grupos parlamentares',
        about: 'Como vota cada grupo, e com quem.' },
      { key: 'deputados', label: 'Deputados', link: '/deputados', details: ['deputado'], note: 'Quem tem lugar',
        about: 'Quem tem lugar, por partido e círculo.' },
      { key: 'votacoes', label: 'Votações', link: '/votacoes', details: ['votacao'], note: 'Na generalidade',
        about: 'Cada votação, partido a partido.' },
      { key: 'iniciativas', label: 'Iniciativas', link: '/iniciativas', details: ['iniciativa'], note: 'Projetos e propostas',
        about: 'O que se propõe, por quem, e onde está.' },
      // 03-12-2026: the Government as people (portugal.gov.pt), and what the Parliament's files say about each post.
      { key: 'governo', label: 'Governo', link: '/governo', details: ['ministro'], note: 'Quem governa',
        about: 'Quem tem cada ministério, e se responde ao Parlamento.' }
    ]
  },
  // Finanças (was Dinheiro): five screens (Entidades: every company and body, each with its page), one question each, one row of cards. Every old address still works: /dinheiro and
  // /barometro redirect, and the screens folded into Contratos and Oportunidades light up the card they now belong to.
  financas: {
    key: 'financas', label: 'Finanças', hub: '/financas', tint: '#2B568B', band: '#F1F4F9', amount: '#2B568B', extra: { label: 'Seguidos', link: '/seguir', key: 'seguir' },
    screens: [
      { key: 'orcamento', label: 'Orçamento', link: '/orcamento', note: 'Quanto há e para onde vai',
        about: 'Para onde vai cada euro, e quem o aprovou.',
        ask: 'Quanto dinheiro tem o Estado, e para onde vai?',
        use: 'O Orçamento aprovado área a área, quanto já foi gasto e que partidos o aprovaram.' },
      { key: 'contratos', label: 'Contratos', link: '/contratos', note: 'Quem gasta e em quê',
        segments: ['ministerios', 'categorias', 'categoria', 'municipios', 'municipio'],
        about: 'Por ministério, por setor e por município.',
        ask: 'Quem gasta e em quê?',
        use: 'Os contratos públicos por ministério, por categoria e por município. Cada linha abre no lugar.' },
      { key: 'entidades', label: 'Entidades', link: '/entidades', details: ['entidade'], note: 'Empresas e organismos',
        about: 'Quem vende ao Estado, e quem compra.',
        ask: 'Quem recebe o dinheiro?',
        use: 'Todas as empresas e organismos com contratos públicos, cada um com a sua página.' },
      { key: 'concorrencia', label: 'Concorrência', link: '/concorrencia', segments: ['barometro'], note: 'O Estado compra bem?',
        about: 'Quanto se compra sem concorrência.',
        ask: 'O Estado compra com concorrência?',
        use: 'Quanto se compra sem concurso, com um só concorrente e logo abaixo dos limites, e quanto fica mais caro depois de assinar.' },
      { key: 'oportunidades', label: 'Oportunidades', link: '/mercado', segments: ['mercado', 'agenda'], note: 'A terminar e abertos',
        about: 'Contratos a terminar e concursos abertos.',
        ask: 'Que contratos públicos posso disputar no meu setor?',
        use: 'Os concursos com prazo a correr e os contratos que terminam nos próximos 12 meses, quem os compra e quem os tem agora, com lista para Excel.' }
    ]
  },
  // Who influences, on the Finanças skeleton (2026-10-26), each card its own question: the laws published and who was heard (the
  // legislative footprint as Parliament's files carry it), the laws still in discussion (consultations included), who spoke to the
  // committees (cross-linked with Em discussão, as Votações with Iniciativas), and who represents whom
  // (the EU register now; the RTRI joins it as a tab from 2027). Last, the lobbying law itself: what is coming (the user, 26 Oct
  // 2026: the card tells readers something new is on its way).
  influencia: {
    key: 'influencia', label: 'Influência', hub: '/influencia', tint: '#5F5168', band: '#F6F4F7', amount: '#7E6491',
    screens: [
      { key: 'leis', label: 'Leis publicadas', link: '/leis', note: 'E quem foi ouvido',
        about: 'Quem foi ouvido antes de cada lei.',
        ask: 'Quem foi ouvido antes de cada lei ser aprovada?',
        use: 'A pegada de cada lei publicada, como o Parlamento a regista: quem opinou, quando e onde ler o parecer.' },
      { key: 'em-discussao', label: 'Em discussão', link: '/em-discussao', segments: ['pareceres', 'consultas'], note: 'Ainda no Parlamento',
        about: 'O que se discute, e onde podes opinar.',
        ask: 'Quem está a ser ouvido sobre as leis em discussão?',
        use: 'Cada lei a caminho, a sua fase e quem foi ouvido até agora; as que estão abertas hoje à opinião de qualquer pessoa.' },
      { key: 'audicoes', label: 'Audições', link: '/audicoes', segments: ['audiencias', 'audicao', 'audiencia'], note: 'Chamadas pelas comissões',
        about: 'Quem as comissões ouviram, e sobre quê.',
        ask: 'Quem falou com os deputados?',
        use: 'Cada audição e cada audiência das comissões, com a data, o assunto e a lei a que se liga, filtradas por quem falou.' },
      { key: 'registo-ue', label: 'Registo UE', link: '/registo-ue', segments: ['organizacao'], note: 'Lobby em Bruxelas',
        about: 'O lobby português em Bruxelas, declarado.',
        ask: 'Quem faz lobby em Bruxelas a partir de Portugal?',
        use: 'Custos, clientes e consultoras que as próprias organizações declararam, com o número do registo.' },
      { key: 'lei-do-lobby', label: 'Lei do lobby', link: '/lei-do-lobby', note: 'O que vem aí',
        about: 'O que a nova lei obriga a publicar, e quando.',
        ask: 'O que muda com a lei do lobby?',
        use: 'As datas da lei, o que cada entidade passa a publicar e o que já se pode ver aqui.' }
    ]
  }
};

/**
 * A theme page's nine screens (docs/design.md §6.5 "A theme page", §6.6), in the order of its three groups: what the strip shows in
 * place of a section's screens on /tema/:key/<screen>. `themed` false: the screen cannot be filtered by theme yet (Partidos), so it
 * opens at its plain address, outside the theme. The names are the theme page's own ("Quem propõe", "Quem recebe").
 */
export interface ThemeScreen { key: string; label: string; section: SectionKey; note: string; themed: boolean; link: string }
export const THEME_STRIP: readonly ThemeScreen[] = [
  { key: 'votacoes', label: 'Votações', section: 'parlamento', note: 'Na generalidade', themed: true, link: 'votacoes' },
  { key: 'iniciativas', label: 'Iniciativas', section: 'parlamento', note: 'Projetos e propostas', themed: true, link: 'iniciativas' },
  { key: 'partidos', label: 'Quem propõe', section: 'parlamento', note: 'Partidos, sem tema', themed: false, link: '/partidos' },
  { key: 'leis', label: 'Leis publicadas', section: 'influencia', note: 'Quem foi ouvido', themed: true, link: 'leis' },
  { key: 'em-discussao', label: 'Em discussão', section: 'influencia', note: 'Ainda no Parlamento', themed: true, link: 'em-discussao' },
  { key: 'audicoes', label: 'Audições', section: 'influencia', note: 'Quem foi ouvido', themed: true, link: 'audicoes' },
  { key: 'orcamento', label: 'Orçamento', section: 'financas', note: 'As áreas do tema', themed: true, link: 'orcamento' },
  { key: 'contratos', label: 'Contratos', section: 'financas', note: 'Dos seus ministérios', themed: true, link: 'contratos' },
  { key: 'entidades', label: 'Quem recebe', section: 'financas', note: 'Fornecedores', themed: true, link: 'entidades' }
];

/** /tema/:key and /tema/:key/<screen>: the theme key and the screen, null on the theme's own page (the theme strip shows on both); null anywhere else. */
export function themePathOf(segments: string[]): { key: string; screen: string | null } | null {
  const [first, key, screen, more] = segments;
  return first === 'tema' && key && !more ? { key, screen: screen ?? null } : null;
}

/** Every first address segment that belongs to a screen and to its detail pages. */
export function segmentsOf(x: Screen): string[] {
  return [x.key, ...(x.segments ?? []), ...(x.details ?? [])];
}

/** The section a first address segment belongs to (screens, their detail pages, the landing page itself, its extra page). */
export function sectionOf(segment: string): SectionKey | null {
  for (const s of Object.values(SECTIONS)) {
    if (segment === s.key || segment === s.extra?.key) return s.key;
    if (s.screens.some(x => segmentsOf(x).includes(segment))) return s.key;
  }
  return null;
}

/**
 * The screen whose strip shows on this address: the screen's own address and its detail pages in every section (a company lights
 * up Entidades, an initiative lights up Iniciativas, a party lights up Partidos), so a reader always sees which screen they are
 * in. Never on an embed.
 */
export function screenOf(segments: string[]): { section: Section; screen: Screen } | null {
  const [first, second] = segments;
  for (const s of Object.values(SECTIONS)) {
    const screen = s.screens.find(x => segmentsOf(x).includes(first));
    if (!screen) continue;
    return second === 'embed' ? null : { section: s, screen };
  }
  return null;
}
