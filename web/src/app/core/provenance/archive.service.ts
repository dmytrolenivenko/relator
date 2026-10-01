import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

/** Shape of public/data/archive.json, written by tools/archive.mjs. */
interface ArchiveFile {
  generatedAt: string;
  publicUrl: string;
  rule: string;
  /** SHA-256 → permanent URL, only for files confirmed in the archive. */
  files: Record<string, string>;
}

/**
 * The permanent copy of each official file, by fingerprint. Absent until tools/archive.mjs
 * has run: then no archive link is shown, rather than a link that might not work.
 */
@Injectable({ providedIn: 'root' })
export class ArchiveService {
  private readonly file = signal<ArchiveFile | null>(null);

  readonly rule = () => this.file()?.rule ?? null;

  constructor() {
    inject(HttpClient).get<ArchiveFile>('data/archive.json').subscribe({
      next: f => this.file.set(f),
      error: () => undefined
    });
  }

  urlOf(sha256: string): string | null {
    return this.file()?.files[sha256] ?? null;
  }
}
