import { Injectable, computed, signal } from '@angular/core';
import { Source, SourceRef } from '../models/party.models';

/** One value inside a receipt. */
export interface ReceiptItem {
  /** What the value is, e.g. "Lugares do PSD". */
  label: string;
  /** The value exactly as shown on the page. */
  value: string;
  src: SourceRef;
  /** A page on the official site where the reader can see the same value. */
  verifyUrl?: string;
}

/**
 * Receipts are keyed by dataset and exact bytes ("ar-base:da13f3f1e596"). Values the page
 * computes itself (counts, subtractions) find the key of the file they were computed from.
 */
export function sourceKey(sources: Source[] | undefined, base: string): string {
  return sources?.find(s => s.id === base || s.id.startsWith(base + ':'))?.id ?? base;
}

/** What the receipt panel shows: one or more values that sit together on screen (e.g. a card). */
export interface Receipt {
  title: string;
  items: ReceiptItem[];
}

/**
 * Holds the official-file receipts and the one the reader opened.
 *
 * A single panel for the whole site, rather than a popover per value, so it works
 * the same on a phone and a desktop.
 */
@Injectable({ providedIn: 'root' })
export class ProvenanceService {
  private readonly sources = signal(new Map<string, Source>());
  private readonly openReceipt = signal<Receipt | null>(null);

  readonly receipt = this.openReceipt.asReadonly();

  /** The official files behind the open receipt, each listed once. */
  readonly receiptSources = computed(() => {
    const receipt = this.openReceipt();
    if (!receipt) return [];
    const ids = [...new Set(receipt.items.map(i => i.src.source))];
    return ids.map(id => this.sources().get(id)).filter((s): s is Source => !!s);
  });

  /** In a fixed order (by id), whatever file loaded first. */
  readonly allSources = computed(() => [...this.sources().values()].sort((a, b) => a.id.localeCompare(b.id)));

  register(sources: Source[]): void {
    const next = new Map(this.sources());
    for (const s of sources) {
      const known = next.get(s.id);
      // Same id = same bytes. Keep the earliest download, so the time shown never depends on load order.
      if (!known || s.fetchedAt < known.fetchedAt) next.set(s.id, s);
    }
    this.sources.set(next);
  }

  sourceOf(id: string): Source | undefined {
    return this.sources().get(id);
  }

  open(receipt: Receipt): void {
    this.openReceipt.set(receipt);
  }

  close(): void {
    this.openReceipt.set(null);
  }
}
