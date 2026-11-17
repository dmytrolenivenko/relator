import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { AgendaIndex, AgendaProfiles, EntidadesLista, EntidadesTop, AgendaShard, PainelFile, BarometroFile, CategoriasFile, TutelasFile, DerivedIndex, EntityIndexFile, EntityShard, Entity, MunicipiosFile, FundosFile } from '../models/derived.models';
import { ProvenanceService } from '../provenance/provenance.service';

const once = <T>(o: Observable<T | null>) => o.pipe(shareReplay({ bufferSize: 1, refCount: false }));

/**
 * Loads the files tools/derived.mjs builds (web/public/derived/): the Barómetro, the categories, the entity shards, the Agenda.
 * Each file once; a missing or broken file is null and the page says so instead of failing.
 */
@Injectable({ providedIn: 'root' })
export class DerivedService {
  private readonly http = inject(HttpClient);
  private readonly provenance = inject(ProvenanceService);
  private readonly shards = new Map<string, Observable<EntityShard | null>>();
  private readonly agendaShards = new Map<string, Observable<AgendaShard | null>>();
  private readonly agendaOnde = new Map<string, Observable<Record<string, string> | null>>();

  /** Build meta: sources, data day, number of pages. */
  readonly index$ = once(this.http.get<DerivedIndex>('derived/index.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  readonly barometro$ = once(this.http.get<BarometroFile>('derived/barometro.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** [nif, name] of every entity page: loaded by the search up front (~1 MB). */
  readonly entityIndex$ = once(this.http.get<EntityIndexFile>('derived/entidades-index.json').pipe(
    map(f => f.entities), catchError(() => of(null))
  ));

  /** The shard a NIF lives in: its 6th to 8th digits. */
  static shardOf(nif: string): string {
    return nif.slice(5, 8);
  }

  /** One entity, or null when there is no page for the NIF (or the shard is missing). */
  entity$(nif: string): Observable<Entity | null> {
    if (!/^\d{9}$/.test(nif)) return of(null);
    const shard = DerivedService.shardOf(nif);
    if (!this.shards.has(shard)) {
      this.shards.set(shard, once(this.http.get<EntityShard>(`derived/entidades/${shard}.json`).pipe(
        tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
      )));
    }
    return this.shards.get(shard)!.pipe(map(s => s?.entities[nif] ?? null));
  }

  /** The shard behind entity$: gives the data day and receipts of the page. */
  shard$(nif: string): Observable<EntityShard | null> {
    this.entity$(nif);
    return this.shards.get(DerivedService.shardOf(nif)) ?? of(null);
  }

  readonly agendaIndex$ = once(this.http.get<AgendaIndex>('derived/agenda/index.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** Buyer type and history, holder volume, for every NIF in the Agenda (loaded with the full answer of /mercado). */
  readonly agendaProfiles$ = once(this.http.get<AgendaProfiles>('derived/agenda/perfis.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** The directory of every company and body with a page (~1.1 MB compressed): loaded behind entidadesTop$, for search and the filters. */
  readonly entidadesLista$ = once(this.http.get<EntidadesLista>('derived/entidades-lista.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** The head of that directory (~30 kB): the biggest names of every role and the counts of all of them. /entidades paints from it, then loads the full list. */
  readonly entidadesTop$ = once(this.http.get<EntidadesTop>('derived/entidades-top.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** The cube behind the /mercado panel: contracts ending, by district, category, kind and month (~0.5 MB). */
  readonly painel$ = once(this.http.get<PainelFile>('derived/agenda/painel.json').pipe(
    tap(f => f.sources && this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** The agenda file a contract id is in (derived/agenda/onde/<last two digits>.json, from the production build's slices); null when unknown or the file is absent (ng serve). */
  agendaWhere$(id: string): Observable<string | null> {
    const k = id.slice(-2).padStart(2, '0');
    if (!this.agendaOnde.has(k)) this.agendaOnde.set(k, once(this.http.get<Record<string, string>>(`derived/agenda/onde/${k}.json`).pipe(catchError(() => of(null)))));
    return this.agendaOnde.get(k)!.pipe(map(m => m?.[id] ?? null));
  }

  agendaShard$(slug: string): Observable<AgendaShard | null> {
    if (!this.agendaShards.has(slug)) this.agendaShards.set(slug, once(this.http.get<AgendaShard>(`derived/agenda/${slug}.json`).pipe(catchError(() => of(null)))));
    return this.agendaShards.get(slug)!;
  }

  /** One market per CPV division (~240 KB): the Dinheiro landing page and the category pages. */
  readonly categorias$ = once(this.http.get<CategoriasFile>('derived/categorias.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** Each buyer's ministry and the money of each ministry (built with the SIOE export). */
  readonly tutelas$ = once(this.http.get<TutelasFile>('derived/tutelas.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  readonly municipios$ = once(this.http.get<MunicipiosFile>('derived/municipios.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));

  /** D4: the country's EU funds (PRR, PT2030) and their biggest recipients (~10 KB); absent when the build's funds stage did not run. */
  readonly fundos$ = once(this.http.get<FundosFile>('derived/fundos.json').pipe(
    tap(f => this.provenance.register(f.sources)), catchError(() => of(null))
  ));
}
