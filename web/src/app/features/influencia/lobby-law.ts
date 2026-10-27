/**
 * The lobbying law in dates (Lei n.º 5-A/2026, de 28 de janeiro, and Lei n.º 37-A/2026, de 28 de julho, which created the RTRI's
 * Conselho de Gestão and set the transitional calendar), and the lists it creates. The dates are the laws' (docs/produto.md §6).
 * `published` is the one thing that is NOT the law's: flip it to true for a list only when its open file exists and its pipeline
 * reads it (docs/fontes.md §4). Until then the page says "ainda não publicado", never a guess.
 */
export interface LawStep { date: string; what: string; law: '5-A/2026' | '37-A/2026'; }
export interface LawList {
  key: string;
  label: string;
  /** What the list answers, in a few words. */
  what: string;
  /** Who publishes it and how often. */
  who: string;
  /** What each record carries, as the law says. */
  fields: string[];
  /** What Relator shows meanwhile, from files already published. */
  meanwhile: { label: string; link: string };
  published: boolean;
}

/** The laws' own pages. */
export const LAW_URLS: Record<LawStep['law'], string | null> = {
  '5-A/2026': 'https://diariodarepublica.pt/dr/detalhe/lei/5-a-2026-1028061007',
  '37-A/2026': null
};

export const LAW_STEPS: LawStep[] = [
  { date: '2026-01-28', law: '5-A/2026', what: 'Publicada a lei do lobby. Cria o Registo de Transparência da Representação de Interesses (RTRI).' },
  { date: '2026-07-27', law: '5-A/2026', what: 'Em vigor. As entidades públicas registam e publicam as audiências que concedem: com quem e sobre quê.' },
  { date: '2026-07-29', law: '37-A/2026', what: 'Em vigor a orgânica do RTRI: um Conselho de Gestão de três membros, junto da Assembleia da República.' },
  { date: '2026-11-30', law: '37-A/2026', what: 'Cada entidade pública abrangida tem aprovadas as regras de publicação das audiências.' },
  { date: '2027-01-01', law: '37-A/2026', what: 'O RTRI passa a funcionar por inteiro. O Conselho de Gestão toma posse.' },
  { date: '2027-03-02', law: '37-A/2026', what: 'Último dia para quem já representava interesses se registar (60 dias).' },
  { date: '2027-04-30', law: '37-A/2026', what: 'Municípios, empresas municipais e entidades intermunicipais aprovam as suas regras.' },
  { date: '2027-06-01', law: '37-A/2026', what: 'Começam as sanções. Os municípios passam a estar abrangidos.' },
  { date: '2027-11-30', law: '37-A/2026', what: 'As freguesias aprovam as suas regras.' },
  { date: '2028-01-01', law: '37-A/2026', what: 'As freguesias passam a estar abrangidas.' }
];

export const LAW_LISTS: LawList[] = [
  { key: 'reunioes', label: 'Reuniões', published: false,
    what: 'Quem foi recebido, quando e sobre quê.',
    who: 'Cada entidade no seu site, sem lista central: comissões e grupos parlamentares todos os meses, o Governo todos os trimestres numa só plataforma.',
    fields: ['Data', 'Quem recebeu', 'Entidade representada', 'Assunto'],
    meanwhile: { label: 'Audições e audiências das comissões', link: '/audicoes' } },
  { key: 'rtri', label: 'Registo RTRI', published: false,
    what: 'Quem representa quem, e com que meios.',
    who: 'Assembleia da República, em acesso livre e em dados abertos. Declarado pelos próprios representantes.',
    fields: ['Número de registo', 'Clientes', 'Interesses e setores', 'Rendimentos da atividade', 'Apoios públicos recebidos'],
    meanwhile: { label: 'Registo de Transparência da UE', link: '/registo-ue' } },
  { key: 'pegada', label: 'Pegada legislativa', published: false,
    what: 'Quem contribuiu para cada lei.',
    who: 'Na página de cada lei, pela entidade que a aprova.',
    fields: ['Lei', 'Quem contribuiu', 'Quando', 'O contributo'],
    meanwhile: { label: 'Leis: quem foi ouvido antes de cada lei', link: '/leis' } }
];

/** The next step on or after the viewer's day, or null once all have passed. */
export const nextStep = (today: string): LawStep | null => LAW_STEPS.find(s => s.date >= today) ?? null;

const utcDay = (iso: string): number => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));

/** Whole days from `from` to `to` (both AAAA-MM-DD), by calendar day so the hour of the viewer's clock never moves it. */
export const daysBetween = (from: string, to: string): number => Math.round((utcDay(to) - utcDay(from)) / 86_400_000);
