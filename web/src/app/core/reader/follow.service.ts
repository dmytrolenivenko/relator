import { Injectable, computed, inject, signal } from '@angular/core';
import { FOLLOW_MAX, Follow, FollowKind, readFollows } from './follow-rules';
import { AvisosService } from './avisos.service';

export type { Follow, FollowKind } from './follow-rules';

/** A followed company or body (the kind every older caller knows). */
export interface Followed {
  nif: string;
  name: string;
}

interface FollowState {
  follows: Follow[];
  /** ISO time of the last visit to /seguir: "novo" means seen by Relator (events) or published (contracts) after it. */
  seen: string;
}

/** Since 24-12-2026: every kind (follow-rules.ts). The list of 'relator.follow.v1' (companies and bodies only) is read once and moved here. */
const KEY = 'relator.follow.v2';
const OLD_KEY = 'relator.follow.v1';

/**
 * "Seguir" a party, a law (an initiative), a theme, a company or a body: the list lives in this browser's localStorage and nowhere
 * else (docs/produto.md §2 rule 10: a followed party is a political opinion). It is written only when the visitor clicks Seguir
 * (or Deixar de seguir), never logged. Until the first click the storage is empty. It is sent only once the visitor asked for the
 * email alerts and confirmed them (AvisosService holds the link): from then on each click also changes the server list, and a party
 * reaches the server only with the separate political consent (docs/ToDo/plano-seguir-email.md §7, F4).
 */
@Injectable({ providedIn: 'root' })
export class FollowService {
  private readonly avisos = inject(AvisosService);
  private readonly state = signal<FollowState>(this.read());

  /** Everything followed, in the order it was followed. */
  readonly follows = () => this.state().follows;
  /** The companies and bodies only, as every older caller knows them. */
  readonly entities = computed((): Followed[] => this.state().follows.filter(f => f.kind === 'entidade').map(f => ({ nif: f.ref, name: f.name })));
  readonly seen = () => this.state().seen;

  /** A company or body (by NIF). */
  isFollowing(nif: string): boolean { return this.has('entidade', nif); }
  /** The click on a company or body: follows when not following, stops when following. */
  toggle(nif: string, name: string): void { this.flip('entidade', nif, name); }

  has(kind: FollowKind, ref: string): boolean {
    return this.state().follows.some(f => f.kind === kind && f.ref === ref);
  }

  /** The click: follows when not following, stops when following. */
  flip(kind: FollowKind, ref: string, name: string): void {
    const cur = this.state(), on = this.has(kind, ref);
    const follows = on ? cur.follows.filter(f => !(f.kind === kind && f.ref === ref)) : [...cur.follows, { kind, ref, name, at: new Date().toISOString() }];
    this.write({ follows: readFollows({ follows }), seen: cur.seen || new Date().toISOString() });
    this.avisos.sync(on ? [] : [{ kind, ref }], on ? [{ kind, ref }] : []);
  }

  /** Follows several at once (Vota tu's «Seguir estes partidos»); the ones already followed stay as they are. */
  addAll(list: readonly { kind: FollowKind; ref: string; name: string }[]): void {
    const cur = this.state(), at = new Date().toISOString();
    const add = list.filter(x => !this.has(x.kind, x.ref)).map(x => ({ ...x, at }));
    if (add.length) this.write({ follows: readFollows({ follows: [...cur.follows, ...add] }), seen: cur.seen || at });
    this.avisos.sync(add.map(x => ({ kind: x.kind, ref: x.ref })), []);
  }

  /** The list as it is after the server's joined it (avisos-rules joinServer): written here, nothing sent back. */
  replace(follows: readonly Follow[]): void {
    const cur = this.state();
    this.write({ follows: readFollows({ follows }), seen: cur.seen || new Date().toISOString() });
  }

  /** Called by /seguir after it shows what is new: from the next visit on, only newer things are new. Does nothing before the first follow. */
  markSeen(): void {
    const cur = this.state();
    if (cur.follows.length) this.write({ ...cur, seen: new Date().toISOString() });
  }

  private read(): FollowState {
    try {
      const now = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (now && Array.isArray(now.follows)) return { follows: readFollows(now), seen: String(now.seen ?? '') };
      // A list saved before every kind existed: companies and bodies, { nif, name }. Moved to the new key on the next write.
      const old = JSON.parse(localStorage.getItem(OLD_KEY) ?? 'null');
      if (old && Array.isArray(old.follows)) return { follows: readFollows(old), seen: String(old.seen ?? '') };
    } catch { /* storage blocked or broken: no follows */ }
    return { follows: [], seen: '' };
  }

  private write(next: FollowState): void {
    this.state.set({ ...next, follows: next.follows.slice(0, FOLLOW_MAX) });
    try {
      if (next.follows.length) localStorage.setItem(KEY, JSON.stringify(this.state()));
      else localStorage.removeItem(KEY);
      localStorage.removeItem(OLD_KEY);
    } catch { /* storage blocked: the follow lasts until the tab closes */ }
  }
}
