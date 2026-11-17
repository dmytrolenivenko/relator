import { Injectable, signal } from '@angular/core';

export interface Followed {
  nif: string;
  name: string;
}

interface FollowState {
  follows: Followed[];
  /** ISO time of the last visit to /seguir: "novo" means published after it. */
  seen: string;
}

const KEY = 'relator.follow.v1';

/**
 * "Seguir" a company or body: the list lives in this browser's localStorage and nowhere else. It is written only when the
 * visitor clicks Seguir (or Deixar de seguir), never logged, never sent. Until the first click the storage is empty.
 */
@Injectable({ providedIn: 'root' })
export class FollowService {
  private readonly state = signal<FollowState>(this.read());

  readonly follows = () => this.state().follows;
  readonly seen = () => this.state().seen;

  isFollowing(nif: string): boolean {
    return this.state().follows.some(f => f.nif === nif);
  }

  /** The click: follows when not following, stops when following. */
  toggle(nif: string, name: string): void {
    const cur = this.state();
    const follows = this.isFollowing(nif) ? cur.follows.filter(f => f.nif !== nif) : [...cur.follows, { nif, name }];
    this.write({ follows, seen: cur.seen || new Date().toISOString() });
  }

  /** Called by /seguir after it shows what is new: from the next visit on, only newer contracts are new. Does nothing before the first follow. */
  markSeen(): void {
    const cur = this.state();
    if (cur.follows.length) this.write({ ...cur, seen: new Date().toISOString() });
  }

  private read(): FollowState {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (raw && Array.isArray(raw.follows)) return { follows: raw.follows.filter((f: Followed) => /^\d{9}$/.test(f?.nif)), seen: String(raw.seen ?? '') };
    } catch { /* storage blocked or broken: no follows */ }
    return { follows: [], seen: '' };
  }

  private write(next: FollowState): void {
    this.state.set(next);
    try {
      if (next.follows.length) localStorage.setItem(KEY, JSON.stringify(next));
      else localStorage.removeItem(KEY);
    } catch { /* storage blocked: the follow lasts until the tab closes */ }
  }
}
