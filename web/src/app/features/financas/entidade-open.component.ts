import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { DerivedService } from '../../core/data/derived.service';
import { FollowService } from '../../core/reader/follow.service';
import { SideView } from '../../core/models/derived.models';
import { eurS } from './fin-format';

/** One key fact of the opened row, built by the list from its own row (so the tiles show before the entity's file is in). */
export interface EntidadeFact { label: string; value: string; sub?: string }

/**
 * What a row of /entidades opens in place (level 2; docs/design.md §7.3 `.od`): what it is → its key facts (from the list's row) →
 * who it deals with most, as cards → its three biggest contracts → «Ver página completa ›» (level 3, /entidade/:nif) and Seguir.
 * The counterparts and the contracts come from the entity's shard (derived/entidades/NNN.json, the same file the page reads),
 * fetched only when a row opens. The side shown is the one the list is filtered by (Compram / Vendem), else the bigger one.
 */
@Component({
  selector: 'vp-entidade-open',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'od eo' },
  template: `
    @if (what()) { <p class="od-what">{{ what() }}</p> }
    <dl class="od-facts">
      @for (f of facts(); track f.label) { <div><dt>{{ f.label }}</dt><dd>{{ f.value }}@if (f.sub) { <small>{{ f.sub }}</small> }</dd></div> }
    </dl>
    @if (entity() === undefined) {
      <p class="hint" data-loading>A carregar…</p>
    } @else {
    @if (view(); as v) {
      @if (who().length) {
        <div class="od-who">
          @for (c of who(); track c.nif) {
            @if (c.linked) { <a class="od-card" [routerLink]="['/entidade', c.nif]"><small>{{ whoLabel() }} · {{ eur(c.euros) }}</small><b>{{ c.name }} ›</b></a> }
            @else { <span class="od-card"><small>{{ whoLabel() }} · {{ eur(c.euros) }}</small><b>{{ c.name }}</b></span> }
          }
        </div>
      }
      @if (v.biggest.length) {
        <div class="eo-big">
          <h4>Maiores contratos</h4>
          <ol>
            @for (r of v.biggest.slice(0, 3); track r.id) {
              <li>
                <span class="eo-what">
                  @if (r.objectOmitted) { <b class="omitted">Objeto omitido (dados pessoais)</b> } @else { <b [title]="r.object || ''">{{ r.object || 'Sem objeto publicado' }}</b> }
                  <small>@if (r.counterpart.linked && r.counterpart.nif) { <a [routerLink]="['/entidade', r.counterpart.nif]">{{ r.counterpart.name }}</a> } @else { {{ r.counterpart.name ?? '—' }} }@if (r.coSuppliers) { e mais {{ r.coSuppliers }} }@if (r.date) { · {{ year(r.date) }} }</small>
                </span>
                <span class="eo-eur">{{ eur(r.euros) }}</span>
                <a class="eo-base" [href]="r.url" target="_blank" rel="noopener" title="Ver no Portal BASE">↗<span class="sr-only">Ver no Portal BASE (abre noutro separador)</span></a>
              </li>
            }
          </ol>
        </div>
      }
    }
    }
    <p class="od-acts">
      <a class="lrow-go" [routerLink]="['/entidade', nif()]">Ver página completa ›</a>
      <button type="button" class="od-btn" [attr.aria-pressed]="follow.isFollowing(nif())" (click)="follow.toggle(nif(), name())">{{ follow.isFollowing(nif()) ? '♥ A seguir' : '♡ Seguir' }}</button>
    </p>
  `,
  styles: `
    :host { display: grid; }
    .od-facts dd small { display: block; margin-top: 1px; font-size: 12.5px; font-weight: 400; color: var(--muted); }
    .eo-big { display: grid; gap: 4px; }
    .eo-big h4 { margin: 0; font-size: 12.5px; font-weight: 600; color: var(--muted); }
    .eo-big ol { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
    .eo-big li { display: grid; grid-template-columns: minmax(0, 1fr) auto 32px; gap: 4px 14px; align-items: center; padding: 8px 2px; border-bottom: 1px solid var(--line); }
    .eo-what { display: grid; gap: 2px; min-width: 0; }
    .eo-what b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 14.5px; font-weight: 600; line-height: 1.35; }
    .eo-what b.omitted { font-weight: 400; color: var(--muted); }
    .eo-what small { font-size: 13px; color: var(--muted); }
    .eo-what small a { font-weight: 600; }
    .eo-eur { font-weight: 600; white-space: nowrap; }
    .eo-base { justify-self: end; font-weight: 600; color: var(--green); text-decoration: none; padding: 6px; }
    @media (max-width: 560px) {
      .eo-big ol { margin: 0; }
      .eo-big li { grid-template-columns: minmax(0, 1fr) auto; }
      .eo-base { display: none; }
      .lrow-go { flex: 1 1 150px; justify-content: center; }
    }
  `
})
export class EntidadeOpenComponent {
  private readonly derived = inject(DerivedService);
  readonly follow = inject(FollowService);

  readonly nif = input.required<string>();
  readonly name = input.required<string>();
  /** «Instituto Público · Ministério da Saúde», or empty. */
  readonly what = input('');
  readonly facts = input<EntidadeFact[]>([]);
  /** The side to show: the list's filter (compra → buyer, vende → supplier), else the one with more euros. */
  readonly side = input<'buyer' | 'supplier'>('buyer');

  /** undefined while the shard loads, null when it has no entry for the NIF. */
  readonly entity = toSignal(toObservable(this.nif).pipe(switchMap(n => this.derived.entity$(n))));
  /** The side asked for, else the other one (a page can have only one). */
  readonly view = computed((): SideView | null => {
    const e = this.entity();
    if (!e) return null;
    return (this.side() === 'buyer' ? e.buyer ?? e.supplier : e.supplier ?? e.buyer) ?? null;
  });
  private readonly shownSide = computed(() => { const e = this.entity(), v = this.view(); return !e || !v ? this.side() : v === e.buyer ? 'buyer' : 'supplier'; });
  /** Three counterparts at most, never the removed-on-request line. */
  readonly who = computed(() => (this.view()?.counterparts ?? []).filter(c => !c.removed && c.name && c.nif).slice(0, 3) as { nif: string; name: string; linked: boolean; euros: number }[]);
  readonly whoLabel = computed(() => this.shownSide() === 'buyer' ? 'Compra a' : 'Vende a');

  readonly eur = eurS;
  year(d: string): string { return d.slice(0, 4); }
}
