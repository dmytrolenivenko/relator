import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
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
      <div class="pick">
        <label for="hist-day">Dia</label>
        <select id="hist-day" [value]="day()?.date" (change)="picked.set($any($event.target).value)">
          @for (d of days(); track d.date) { <option [value]="d.date">{{ d.date | date:'d MMMM y':'UTC':'pt' }}</option> }
        </select>
        @if (day(); as d) { <span class="muted">{{ count(d) }} ficheiros · {{ d.bytes / 1048576 | number:'1.0-1':'pt' }} MB</span> }
      </div>
      @if (day(); as d) {
        <ul class="folders">
          @for (f of d.folders; track f.id) {
            <li>
              <details>
                <summary><span class="label">{{ f.label }}</span> <span class="muted">· {{ f.files.length }} {{ f.files.length === 1 ? 'ficheiro' : 'ficheiros' }}</span></summary>
                <ul class="files">
                  @for (x of f.files; track x.key) {
                    <li><a [href]="x.url" target="_blank" rel="noopener">{{ x.name }}</a>
                      <span class="muted">· {{ x.bytes / 1048576 | number:'1.0-1':'pt' }} MB · SHA-256 {{ x.sha12 }}…</span></li>
                  }
                </ul>
              </details>
            </li>
          }
        </ul>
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
    /* One day at a time: pick it, then open a source to see its files. */
    .pick { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; font-size: 14px; }
    .pick label { font-weight: 600; }
    ul { list-style: none; margin: 0; padding: 0; }
    .folders { border-top: 1px solid var(--line); }
    .folders > li { border-bottom: 1px solid var(--line); }
    summary { cursor: pointer; padding: 12px 4px; font-size: 15px; }
    summary:hover .label { color: var(--green); }
    .label { font-weight: 600; }
    .files { display: grid; gap: 6px; padding: 0 4px 14px 22px; font-size: 14px; }
    .files li { overflow-wrap: anywhere; }
    .files .muted { font-size: 13px; }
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

  /** The day the reader picked; null = the newest. */
  readonly picked = signal<string | null>(null);
  readonly day = computed((): Day | null => this.days().find(d => d.date === this.picked()) ?? this.days()[0] ?? null);

  count(d: Day): number {
    return d.folders.reduce((n, f) => n + f.files.length, 0);
  }
}
