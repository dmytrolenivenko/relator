import { pontos } from './pontos';

/*
 * One scene per act of «O teu percurso», drawn on the act's cover so that every act opens in a place of its own (plan «O teu percurso 3→8»,
 * §8b): a desk of topics, a stage of bubbles, two desks with stamps, the hemicycle, red tape across the field, a spotlight on the masks,
 * two facing, the ballot and the urn, the booth. Same people as everywhere (pontos.ts), same greys and greens as the rest of the site;
 * nothing here is a party colour and nothing here moves with a score, so a scene never hints at who is closer.
 */
const INK = '#1C2621', GREEN = '#046A38', GREEN_SOFT = '#EEF5F0', LINE = '#C9D1CC', PAPER = '#E7ECE8', RED = '#DA291C';
const GREYS = ['#C3BAA8', '#B5ADA5', '#8FB9A1', '#C9D1CC', '#9AA59F'];
const P = (cx: number, cy: number, r: number, fill: string, o: Partial<Parameters<typeof pontos>[0]> = {}): string => pontos({ cx, cy, r, fill, ...o });
const bubble = (x: number, y: number, w: number, hi = false): string =>
  `<g><rect x="${x}" y="${y}" width="${w}" height="26" rx="8" fill="#fff" stroke="${hi ? GREEN : LINE}" stroke-width="${hi ? 2 : 1.2}"/><path d="M${x + w / 2 - 5} ${y + 25} l5 8 l5 -8z" fill="#fff" stroke="${hi ? GREEN : LINE}" stroke-width="${hi ? 2 : 1.2}"/><rect x="${x + 8}" y="${y + 7}" width="${w - 16}" height="3.4" rx="1.7" fill="${hi ? GREEN : LINE}"/><rect x="${x + 8}" y="${y + 14}" width="${(w - 16) * .6}" height="3.4" rx="1.7" fill="${LINE}"/></g>`;

function hemicycle(): string {
  const rows = [[30, 9], [46, 13], [62, 17], [78, 21]], lit = new Set([2, 3, 4, 8, 9, 15, 16, 22, 23, 24, 33, 34, 40, 41]);
  let n = 0, s = '';
  for (const [r, count] of rows) for (let i = 0; i < count; i++) {
    const a = Math.PI + Math.PI * (i + .5) / count;
    s += `<circle cx="${(180 + r * 1.7 * Math.cos(a)).toFixed(1)}" cy="${(92 + r * Math.sin(a)).toFixed(1)}" r="4.2" fill="${lit.has(n++) ? GREEN : LINE}"/>`;
  }
  return s;
}

const ART: Record<string, string> = {
  /* 1 · a desk of topics: tiles in a row, one lifted towards the tray */
  temas: `${[0, 1, 2, 3, 4].map(i => `<rect x="${34 + i * 60}" y="${i === 2 ? 14 : 28}" width="48" height="34" rx="8" fill="${i === 2 ? GREEN : '#fff'}" stroke="${i === 2 ? GREEN : LINE}" stroke-width="1.4"/><rect x="${44 + i * 60}" y="${(i === 2 ? 14 : 28) + 11}" width="28" height="4" rx="2" fill="${i === 2 ? '#fff' : LINE}"/><rect x="${44 + i * 60}" y="${(i === 2 ? 14 : 28) + 20}" width="18" height="4" rx="2" fill="${i === 2 ? '#CFE5D5' : PAPER}"/>`).join('')}
    <rect x="70" y="66" width="220" height="24" rx="12" fill="${PAPER}" stroke="${LINE}"/><rect x="82" y="73" width="46" height="10" rx="5" fill="${GREEN}"/><rect x="134" y="73" width="38" height="10" rx="5" fill="${GREEN}" opacity=".55"/><rect x="178" y="73" width="30" height="10" rx="5" fill="#fff" stroke="${LINE}"/>`,
  /* 2 · a stage: three masked people at lecterns, each with a bubble; the one in the middle signed */
  prometem: `<rect x="0" y="84" width="360" height="16" fill="${PAPER}"/>${[70, 180, 290].map((x, i) => `${bubble(x - 36, 6, 72, i === 1)}${P(x, 58, 14, GREYS[i], { hands: i === 1 ? 'up' : undefined, mouth: i === 1 ? 'grin' : 'smile', blink: 3.8 + i * .6, delay: i * .5 })}<path d="M${x - 24} 80 h48 l-6 18 h-36z" fill="#fff" stroke="${LINE}" stroke-width="1.3"/>`).join('')}`,
  /* 3 · two desks, a sheet on each, the stamp landing between them */
  queres: `<rect x="30" y="64" width="120" height="8" rx="3" fill="${LINE}"/><rect x="210" y="64" width="120" height="8" rx="3" fill="${LINE}"/>
    <g transform="rotate(-4 90 44)"><rect x="52" y="12" width="76" height="52" rx="5" fill="#fff" stroke="${LINE}" stroke-width="1.3"/><rect x="62" y="22" width="56" height="4" rx="2" fill="${LINE}"/><rect x="62" y="31" width="42" height="4" rx="2" fill="${LINE}"/><rect x="62" y="40" width="50" height="4" rx="2" fill="${PAPER}"/><circle cx="108" cy="52" r="11" fill="none" stroke="${GREEN}" stroke-width="2.4"/><path d="M102 52 l4 4 l8 -9" stroke="${GREEN}" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
    <g transform="rotate(4 270 44)"><rect x="232" y="12" width="76" height="52" rx="5" fill="#fff" stroke="${LINE}" stroke-width="1.3"/><rect x="242" y="22" width="56" height="4" rx="2" fill="${LINE}"/><rect x="242" y="31" width="42" height="4" rx="2" fill="${LINE}"/><rect x="242" y="40" width="50" height="4" rx="2" fill="${PAPER}"/></g>
    <circle cx="180" cy="42" r="15" fill="${GREEN_SOFT}" stroke="${GREEN}" stroke-width="1.4"/><text x="180" y="47" text-anchor="middle" font-size="13" font-weight="700" fill="${GREEN}" font-family="inherit">ou</text>`,
  /* 4 · the hemicycle, some seats lit */
  cartas: `<path d="M20 92 H340" stroke="${LINE}" stroke-width="2"/>${hemicycle()}${P(180, 76, 12, '#8FB9A1', { mouth: 'smile' })}`,
  /* 5 · red tape across the field; two people it cut */
  linhas: `${[60, 120, 180, 240, 300].map((x, i) => P(x, 62 - (i % 2) * 14, 12, GREYS[i], { mouth: i === 1 || i === 3 ? 'frown' : 'smile', blink: 3.5 + i * .4 })).join('')}
    <g transform="rotate(-7 180 50)"><rect x="-10" y="40" width="380" height="14" fill="${RED}"/>${Array.from({ length: 20 }, (_, i) => `<path d="M${i * 20 - 8} 40 l9 14 h-9 l-9 -14z" fill="#fff" opacity=".85"/>`).join('')}</g>
    ${[120, 240].map(x => `<circle cx="${x + 12}" cy="${x === 120 ? 38 : 38}" r="8" fill="${RED}"/><path d="M${x + 8.5} ${35} l7 7 M${x + 15.5} 35 l-7 7" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`).join('')}`,
  /* 6 · a spotlight, the masks coming off */
  dossie: `<path d="M180 0 L100 100 H260z" fill="${GREEN_SOFT}"/><path d="M180 0 L40 100 H140z" fill="${GREEN_SOFT}" opacity=".6"/><path d="M180 0 L220 100 H320z" fill="${GREEN_SOFT}" opacity=".6"/>
    ${[[100, GREYS[0]], [180, GREYS[2]], [260, GREYS[1]]].map(([x, c], i) => P(x as number, 62, i === 1 ? 17 : 14, c as string, { hands: 'up', mouth: 'grin', blink: 3.6 + i * .5 })).join('')}
    <g transform="rotate(-14 150 24)"><ellipse cx="150" cy="24" rx="20" ry="11" fill="#fff" stroke="${LINE}" stroke-width="1.3"/><ellipse cx="142" cy="23" rx="4" ry="2.6" fill="${LINE}"/><ellipse cx="158" cy="23" rx="4" ry="2.6" fill="${LINE}"/></g>`,
  /* 7 · Frente a frente: two people facing */
  final: `${P(110, 54, 20, GREYS[0], { mouth: 'open', blink: 3.4 })}${P(250, 54, 20, GREYS[1], { mouth: 'smile', blink: 4.2, delay: .6 })}
    <circle cx="180" cy="50" r="17" fill="#fff" stroke="${GREEN}" stroke-width="1.6"/><path d="M172 42 l16 16 M188 42 l-16 16" stroke="${GREEN}" stroke-width="2.6" stroke-linecap="round" opacity="0"/><text x="180" y="55" text-anchor="middle" font-size="14" font-weight="800" fill="${GREEN}" font-family="inherit">vs</text>`,
  /* 8 · the paper going into the box */
  boletim: `<ellipse cx="180" cy="94" rx="64" ry="4" fill="${INK}" opacity=".12"/><rect x="132" y="38" width="96" height="54" rx="8" fill="${PAPER}"/><rect x="124" y="28" width="112" height="14" rx="5" fill="${LINE}"/><rect x="160" y="33" width="40" height="4" rx="2" fill="${INK}"/>
    <g transform="rotate(-8 180 16)"><rect x="152" y="-8" width="56" height="42" rx="3" fill="#fff" stroke="${LINE}" stroke-width="1.3"/><rect x="160" y="2" width="30" height="3.4" rx="1.7" fill="${LINE}"/><rect x="160" y="10" width="9" height="9" rx="2" fill="none" stroke="${INK}" stroke-width="1.4"/><path d="M161.5 11.5 l6 6 M167.5 11.5 l-6 6" stroke="${GREEN}" stroke-width="2" stroke-linecap="round"/></g>`,
  /* 9 · the polling booth */
  dia: `<ellipse cx="180" cy="94" rx="90" ry="3.4" fill="${INK}" opacity=".12"/><rect x="104" y="8" width="152" height="10" rx="4" fill="${LINE}"/><path d="M112 18 h60 v72 h-60z M188 18 h60 v72 h-60z" fill="${PAPER}" stroke="${LINE}"/><rect x="150" y="38" width="60" height="52" rx="4" fill="#fff" stroke="${LINE}"/><rect x="160" y="48" width="40" height="5" rx="2.5" fill="${LINE}"/><rect x="160" y="60" width="11" height="11" rx="2.5" fill="none" stroke="${INK}" stroke-width="1.8"/><path d="M162.5 62.5 l6 6 M168.5 62.5 l-6 6" stroke="${GREEN}" stroke-width="2.4" stroke-linecap="round"/><rect x="160" y="78" width="40" height="3.6" rx="1.8" fill="${PAPER}"/>`
};

/** The scene of an act's cover (empty for an unknown chapter). */
export function scene(ch: string): string {
  const art = ART[ch];
  return art ? `<div class="pt-scene sc-${ch}" aria-hidden="true"><svg viewBox="0 0 360 100" preserveAspectRatio="xMidYMid meet">${art}</svg></div>` : '';
}
