import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataFlag, FlagsService } from './flags.service';

/** "2026-10-02" → "02-10-2026", the site's date format. */
const day = (iso: string | null | undefined): string => (iso ? iso.split('-').reverse().join('-') : 'data desconhecida');

/**
 * A quiet, closed-by-default note while the last run published values that changed much more than usual.
 * Every line is built from flags.json: what changed, the previous value and the day of that file version.
 */
@Component({
  selector: 'vp-flags-notice',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (flags.items().length) {
      <details class="flags">
        <summary>Algumas mudanças nos ficheiros oficiais são maiores do que o habitual. Mostramos os dados tal como foram publicados.</summary>
        <ul>
          @for (f of flags.general(); track $index) { <li>{{ line(f) }}</li> }
          @if (flags.deputies().length; as n) {
            <li>Atividade de {{ n }} {{ n === 1 ? 'deputado' : 'deputados' }}: algumas contagens desceram para menos de metade; cada página indica o valor anterior.
              @for (d of flags.deputies(); track d.id; let last = $last) { <a [routerLink]="['/deputado', d.id]">{{ d.name }}</a>@if (!last) {, } }</li>
          }
        </ul>
        <p>Uma mudança destas pode ser real ou vir do próprio ficheiro. Pode valer a pena confirmar em
          <a href="https://www.parlamento.pt" target="_blank" rel="noopener">parlamento.pt ↗</a>.</p>
      </details>
    }
  `,
  styles: `
    .flags { margin: 0 0 16px; padding: 8px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); font-size: 14px; color: var(--muted); }
    summary { cursor: pointer; }
    ul { margin: 8px 0; padding-left: 20px; display: grid; gap: 4px; }
    p { margin: 0; }
  `
})
export class FlagsNoticeComponent {
  readonly flags = inject(FlagsService);

  line(f: DataFlag): string {
    const before = `eram ${f.was} na versão de ${day(f.wasDate)}`;
    switch (f.kind) {
      case 'party-seats': return `Lugares de ${f.party}: ${f.now} no ficheiro atual; ${before}.`;
      case 'seats-total': return `Deputados contados no ficheiro atual: ${f.now}; ${before}.`;
      case 'register': return `Partidos no registo do Tribunal Constitucional: ${f.now}; ${before}.`;
      case 'leaders': return `Líderes parlamentares indicados no ficheiro atual: ${f.now}; ${before}.`;
      case 'bios': return `Deputados com biografia no ficheiro atual: ${f.now}; ${before}.`;
      case 'glossary': return `Termos no glossário oficial: ${f.now}; ${before}.`;
      case 'vote-changed': return `A votação ${f.vote}${f.date ? ` (${day(f.date)})` : ''} mudou no ficheiro oficial desde a versão de ${day(f.wasDate)}` +
        (f.wasResult !== f.nowResult ? `: era ${f.wasResult ?? 'sem resultado'}, agora ${f.nowResult ?? 'sem resultado'}.` : ' (posições dos partidos).');
      case 'vote-gone': return `A votação ${f.vote}${f.date ? ` (${day(f.date)})` : ''} deixou de constar do ficheiro oficial; estava na versão de ${day(f.wasDate)}.`;
      default: return '';
    }
  }
}
