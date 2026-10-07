import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivityService } from '../../core/activity.service';
import { DeputiesService } from '../../core/deputies.service';
import { DeputyActivityService } from '../../core/deputy-activity.service';
import { PartiesService } from '../../core/parties.service';
import { ArchiveService, ArchivedFile } from '../../core/provenance/archive.service';
import { ProvenanceService } from '../../core/provenance/provenance.service';
import { VotesService } from '../../core/votes.service';

interface Folder { id: string; label: string; files: (ArchivedFile & { name: string; sha12: string })[] }
interface Day { date: string; folders: Folder[]; bytes: number }

/**
 * "Histórico": every file in the permanent archive, by the day it entered it, then by source.
 * The list is archive.json's `all`, read from the bucket by tools/archive.mjs on every run: nothing typed.
 */
@Component({
  selector: 'vp-history',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  template: `
    <section class="intro">
      <h1 class="title">Histórico</h1>
      <p>Todas as versões dos ficheiros oficiais que o Relator.pt usou, guardadas num arquivo onde nada pode ser alterado ou apagado.
         Cada versão fica no dia em que entrou no arquivo. Um ficheiro que não mudou não é guardado outra vez.</p>
      @if (archive.generatedAt(); as t) { <p class="muted">Lista atualizada a {{ t | date:'dd-MM-y, HH:mm':'':'pt' }}.</p> }
    </section>

    @if (!archive.settled()) {
      <p data-loading>A carregar…</p>
    } @else if (!days().length) {
      <p class="muted">O arquivo ainda não tem ficheiros.</p>
    } @else {
      @for (d of days(); track d.date) {
        <section class="day">
          <h2>{{ d.date | date:'d MMMM y':'UTC':'pt' }} <span class="muted">· {{ count(d) }} ficheiros · {{ d.bytes / 1048576 | number:'1.0-1':'pt' }} MB</span></h2>
          @for (f of d.folders; track f.id) {
            <div class="folder">
              <h3>{{ f.label }} <code>{{ f.id }}/</code></h3>
              <ul>
                @for (x of f.files; track x.key) {
                  <li><a [href]="x.url" target="_blank" rel="noopener">{{ x.name }}</a>
                    <span class="muted">· {{ x.bytes | number:'1.0-0':'pt' }} bytes · SHA-256 {{ x.sha12 }}…</span></li>
                }
              </ul>
            </div>
          }
        </section>
      }
      @if (archive.rule(); as rule) { <p class="muted rule">{{ rule }}</p> }
    }
  `,
  styles: `
    :host { display: grid; gap: 24px; }
    .title { margin: 0 0 12px; font-size: clamp(30px, 5vw, 44px); font-weight: 600; letter-spacing: -.02em; }
    .intro p { margin: 0 0 8px; max-width: 64ch; font-size: 17px; }
    .muted { color: var(--muted); font-weight: 400; }
    .intro .muted { font-size: 14px; }
    .day { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px; display: grid; gap: 14px; }
    .day h2 { margin: 0; font-size: 19px; font-weight: 600; }
    .day h2 .muted { font-size: 14px; }
    .folder h3 { margin: 0 0 6px; font-size: 15px; font-weight: 600; }
    code { font-family: var(--mono); font-size: 12px; background: var(--band); padding: 1px 5px; border-radius: 4px; font-weight: 400; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: 14px; }
    li { overflow-wrap: anywhere; }
    li .muted { font-size: 13px; }
    .rule { font-size: 13.5px; max-width: 72ch; margin: 0; }
  `
})
export class HistoryComponent {
  readonly archive = inject(ArchiveService);
  private readonly provenance = inject(ProvenanceService);

  // Loading the data files registers their receipts: they give each source folder its official name.
  private readonly parties = toSignal(inject(PartiesService).file$);
  private readonly votes = toSignal(inject(VotesService).file$);
  private readonly deputies = toSignal(inject(DeputiesService).file$);
  private readonly activity = toSignal(inject(ActivityService).file$);
  private readonly deputyActivity = toSignal(inject(DeputyActivityService).shared$);

  /** Folder id ("ar-iniciativas") → the receipt's name; a source the current data no longer uses keeps its id. */
  private readonly names = computed(() => {
    const m = new Map<string, string>();
    for (const s of this.provenance.allSources()) m.set(s.id.split(':')[0], s.name);
    return m;
  });

  /** Newest day first; sources in the archive's order (alphabetical by folder). */
  readonly days = computed<Day[]>(() => {
    const byDay = new Map<string, Map<string, Folder>>();
    const bytes = new Map<string, number>();
    for (const f of this.archive.all()) {
      const [date, id, name] = f.key.split('/');
      if (!date || !id || !name) continue;
      const folders = byDay.get(date) ?? byDay.set(date, new Map()).get(date)!;
      const label = id === 'logos' ? 'Símbolos dos partidos' : this.names().get(id) ?? id;
      const folder = folders.get(id) ?? folders.set(id, { id, label, files: [] }).get(id)!;
      folder.files.push({ ...f, name: name.slice(13), sha12: name.slice(0, 12) });
      bytes.set(date, (bytes.get(date) ?? 0) + f.bytes);
    }
    return [...byDay].sort(([a], [b]) => b.localeCompare(a))
      .map(([date, folders]) => ({ date, folders: [...folders.values()], bytes: bytes.get(date) ?? 0 }));
  });

  count(d: Day): number {
    return d.folders.reduce((n, f) => n + f.files.length, 0);
  }
}
