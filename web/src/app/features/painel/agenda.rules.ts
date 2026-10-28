/*
 * The Agenda's rules and its two files to take away (spreadsheet, calendar), used by Oportunidades (painel) and the entity page.
 * The Agenda used to be its own page (/agenda, now Oportunidades' list); its rules stayed the same.
 */

/** Window of planned ends, counted from the viewer's own today (docs §7 M3: +30 to +365 days). */
export const FROM_DAYS = 30, TO_DAYS = 365;
export const RULE_END = 'Fim previsto = dataCelebracaoContrato + prazoExecucao (dias), só contratos de serviços ou de locação com valor de 5 000 € ou mais. Renovado = o mesmo adjudicante (NIF) assinou, pelo menos 1 dia depois e noutro procedimento, outro contrato com o mesmo código CPV de 8 dígitos.';
/** §8 END, whole: once over the lists, not on every row. */
export const END_NOTE = 'Fim previsto = data de celebração + prazo de execução. Coincide com o fim real (±1 mês) em 47% dos casos.';

/** One contract to take away. `end` is a day (YYYY-MM-DD) or, for the national list, a month (YYYY-MM). */
export interface ExportRow { id: string; end: string; euros: number; buyer: string; buyerNif: string; holders: string; cpv: string; category: string; kind: string; object: string; url: string }

const isoLocal = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** One cell of a CSV row (";" separated, as a Portuguese Excel expects). */
const csvCell = (v: string | number): string => `"${String(v).replace(/"/g, '""')}"`;
/** Text of an .ics property: commas, semicolons, backslashes and line breaks escaped. */
const icsText = (v: string): string => v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
/** A content line folded at 73 characters, as the format asks. */
const icsLine = (l: string): string => l.length <= 73 ? l : l.match(/.{1,72}/g)!.join('\r\n ');
const compact = (iso: string): string => iso.replace(/-/g, '');
const nextDay = (iso: string): string => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + 1); return compact(isoLocal(d)); };

function save(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The list on screen as a spreadsheet. */
export function downloadCsv(rows: ExportRow[], stem: string): void {
  const head = ['Fim previsto', 'Valor (€)', 'Comprador', 'NIF do comprador', 'Quem tem o contrato', 'Código CPV', 'Categoria', 'Forma de atribuição', 'Objeto', 'Portal BASE'];
  const lines = rows.map(v => [v.end, v.euros, v.buyer, v.buyerNif, v.holders, v.cpv, v.category, v.kind, v.object, v.url].map(csvCell).join(';'));
  save(`contratos-a-terminar-${stem}.csv`, 'text/csv;charset=utf-8', '\uFEFF' + [head.map(csvCell).join(';'), ...lines].join('\r\n'));
}

/** The planned ends (days only) as all-day events, to join to any calendar app; at most 1 000. */
export function downloadCalendar(rows: ExportRow[], stem: string, eur: (v: number) => string): void {
  const ev = rows.filter(v => v.end.length === 10).slice(0, 1000).flatMap(v => [
    'BEGIN:VEVENT', `UID:${v.id}@relator.pt`, `DTSTAMP:${compact(isoLocal(new Date()))}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(v.end)}`, `DTEND;VALUE=DATE:${nextDay(v.end)}`,
    icsText(`SUMMARY:Fim previsto: ${v.buyer}, ${v.category}`),
    icsText(`DESCRIPTION:${eur(v.euros)} · ${v.kind} · Quem tem o contrato: ${v.holders}\n${v.object}`),
    `URL:${v.url}`, 'END:VEVENT'
  ]);
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Relator.pt//Contratos a terminar//PT', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].map(icsLine).join('\r\n') + '\r\n';
  save(`contratos-a-terminar-${stem}.ics`, 'text/calendar;charset=utf-8', text);
}
