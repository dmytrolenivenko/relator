import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { GlossaryFile, GlossaryTerm } from '../models/vote.models';
import { ProvenanceService } from '../provenance/provenance.service';

export const GLOSSARY_URL = 'https://www.parlamento.pt/Paginas/Glossario.aspx';

/** The official glossary of the Assembleia da República, loaded once. */
@Injectable({ providedIn: 'root' })
export class GlossaryService {
  private readonly byTerm = signal(new Map<string, GlossaryTerm>());

  constructor() {
    const provenance = inject(ProvenanceService);
    inject(HttpClient).get<GlossaryFile>('data/glossary.json').subscribe({
      next: file => {
        provenance.register(file.sources);
        this.byTerm.set(new Map(file.terms.map(t => [t.term.toLowerCase(), t])));
      },
      error: () => undefined // no glossary → terms render as plain text
    });
  }

  /**
   * The official entry for an exact official term. An entry that is only a "V." cross-reference
   * follows it once, when the target exists with exactly that name.
   * Unknown terms return undefined: we never show an explanation we do not have.
   */
  lookup(term: string): GlossaryTerm | undefined {
    const map = this.byTerm();
    const entry = map.get(term.toLowerCase());
    if (entry && !entry.definition && entry.seeAlso?.length) return map.get(entry.seeAlso[0].toLowerCase());
    return entry;
  }
}
