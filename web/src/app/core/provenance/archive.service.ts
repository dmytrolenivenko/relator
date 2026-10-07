import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';

/** One file in the archive: key under original/ ("<day>/<source>/<sha12>-<file>"), address, size. */
export interface ArchivedFile {
  key: string;
  url: string;
  bytes: number;
}

/** Shape of public/data/archive.json, written by tools/archive.mjs. */
interface ArchiveFile {
  generatedAt: string;
  publicUrl: string;
  rule: string;
  /** SHA-256 → permanent URL, only for files confirmed in the archive. */
  files: Record<string, string>;
  /** Every file in the archive, read from the bucket (absent in files written before the list existed). */
  all?: ArchivedFile[];
}

/**
 * The permanent copy of each official file, by fingerprint. Absent until tools/archive.mjs
 * has run: then no archive link is shown, rather than a link that might not work.
 */
@Injectable({ providedIn: 'root' })
export class ArchiveService {
  private readonly file = signal<ArchiveFile | null>(null);
  private readonly failed = signal(false);

  readonly rule = () => this.file()?.rule ?? null;
  readonly generatedAt = () => this.file()?.generatedAt ?? null;
  readonly all = () => this.file()?.all ?? [];
  /** True once archive.json answered (or failed): the Histórico tab can tell "empty" from "loading". */
  readonly settled = () => !!this.file() || this.failed();

  constructor() {
    inject(HttpClient).get<ArchiveFile>('data/archive.json').subscribe({
      next: f => this.file.set(f),
      error: () => this.failed.set(true)
    });
  }

  urlOf(sha256: string): string | null {
    return this.file()?.files[sha256] ?? null;
  }
}
