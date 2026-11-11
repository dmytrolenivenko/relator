import { Signal, signal } from '@angular/core';
import { ReceiptItem } from '../../core/provenance/provenance.service';

/** What the figure's own page (L3 head and facts) reads from the figure drawn inside it: its heading and the receipt of its «Fonte». */
export interface FigureShown { heading: Signal<string>; items: Signal<ReceiptItem[]> }

/** Provided by the page; the `vp-figure` in page mode registers itself, so the head, drawn before it, can show its heading and source. */
export class FigureHost { readonly shown = signal<FigureShown | null>(null); }
