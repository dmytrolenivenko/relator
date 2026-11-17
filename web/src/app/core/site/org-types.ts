/**
 * Types of organisation: *who is it*. Two hue families, so a type never reads as a theme or a party: petrol-teal for a public
 * body, violet for private and civil society; the shade says which kind. Built from two official classifications: the SIOE type
 * of a public buyer (entidades-*.json `types`) and the EU Transparency Register's category (registo-ue.json). The rule and every
 * value: docs/design.md §4.7. Each colour is at least 3:1 on white. Never in the same chart as themes or parties.
 */
export type OrgTypeKey = 'estado' | 'autarquia' | 'publica' | 'privado' | 'assoc' | 'ong';

export interface OrgType { key: OrgTypeKey; label: string; /** One or two words, for a chart's key on a card. */ short: string; color: string }

/** In the order of the legend: public bodies (teal), then private and civil society (violet). */
export const ORG_TYPES: readonly OrgType[] = [
  { key: 'estado', label: 'Estado e organismos públicos', short: 'Estado', color: '#07595E' },
  { key: 'autarquia', label: 'Autarquias', short: 'Autarquia', color: '#3E7677' },
  { key: 'publica', label: 'Empresas públicas', short: 'Emp. pública', color: '#679491' },
  { key: 'privado', label: 'Empresas e outros privados', short: 'Privado', color: '#76377A' },
  { key: 'assoc', label: 'Associações e sindicatos', short: 'Associação', color: '#8C5A9D' },
  { key: 'ong', label: 'ONG, academia e think tanks', short: 'ONG e academia', color: '#A27CBF' }
];

/** SIOE type keys (entidades `types`) → type. "Fora do SIOE": a buyer outside the public sector's own register, so private. */
const SIOE: Readonly<Record<string, OrgTypeKey>> = { est: 'estado', saude: 'estado', mun: 'autarquia', fre: 'autarquia', emp: 'publica', out: 'privado' };

/** The EU register's categories (registrationCategory, as the file writes them) → type. */
const EU: Readonly<Record<string, OrgTypeKey>> = {
  'Companies & groups': 'privado',
  'Professional consultancies': 'privado',
  'Law firms': 'privado',
  'Trade and business associations': 'assoc',
  'Trade unions and professional associations': 'assoc',
  'Non-governmental organisations, platforms and networks and similar': 'ong',
  'Academic institutions': 'ong',
  'Think tanks and research institutions': 'ong',
  'Organisations representing churches and religious communities': 'ong',
  'Other organisations, public or mixed entities': 'estado',
  'Associations and networks of public authorities': 'autarquia'
};

/** Unknown or missing type: the themes' residual grey, always labelled. */
export const ORG_GREY = '#C2C8C4';

/** Shown wherever these colours appear (as THEME_RULE). */
export const ORG_TYPE_RULE = 'Cores por tipo de organização, escolhidas pelo Relator.pt: azul-petróleo para organismos públicos (Estado, autarquias, empresas públicas), violeta para privados e sociedade civil (empresas, associações e sindicatos, ONG e academia). O tipo vem do registo oficial do setor público (SIOE) para quem compra, e da categoria do Registo de Transparência da UE para quem faz lobby. As cores não vêm dos ficheiros oficiais.';

export const orgType = (k: OrgTypeKey | null | undefined): OrgType | null => k ? ORG_TYPES.find(t => t.key === k) ?? null : null;
/** A SIOE type key's type (null when the row has none: a supplier, or a build without the SIOE export). */
export const sioeType = (sioeKey: string | null | undefined): OrgType | null => orgType(sioeKey ? SIOE[sioeKey] : null);
export const euType = (category: string | null | undefined): OrgType | null => orgType(category ? EU[category] : null);
export const orgColor = (t: OrgType | null): string => t?.color ?? ORG_GREY;

/** A chart's key: each type present once, in the legend's order, then "Sem tipo" if any mark has none. */
export function orgTypeKey(types: readonly (OrgType | null)[]): { label: string; color: string }[] {
  const seen = new Set(types.map(t => t?.key ?? null));
  return [...ORG_TYPES.filter(t => seen.has(t.key)).map(t => ({ label: t.short, color: t.color })), ...(seen.has(null) ? [{ label: 'Sem tipo', color: ORG_GREY }] : [])];
}
