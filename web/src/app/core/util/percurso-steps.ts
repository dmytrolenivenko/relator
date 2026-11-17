import { PercursoFile, Stage } from '../models/activity.models';

export type StepState = 'done' | 'now' | 'ok' | 'no' | 'stop' | 'todo' | 'never';

/** The state of step k of a route, for an initiative that reached step s.i and may have ended (as the Percurso shows it). */
export function stepState(k: number, s: Pick<Stage, 'i' | 'end'>): StepState {
  const endState: StepState = s.end === 'publicada' ? 'ok' : s.end === 'rejeitada' || s.end === 'nao-admitida' ? 'no' : s.end ? 'stop' : 'now';
  return k < s.i ? 'done' : k === s.i ? endState : s.end ? 'never' : 'todo';
}

export interface RouteStep { key: string; name: string; state: StepState; from: string | null; to: string | null }

/** The route of one initiative, step by step with the first and last date of each (percurso.json). Null when the file does not have it. */
export function routeSteps(f: PercursoFile | null | undefined, iniId: string, s: Pick<Stage, 'i' | 'end'>): RouteStep[] | null {
  const ini = f?.initiatives[iniId];
  if (!f || !ini) return null;
  return (f.routes[ini.r] ?? []).map((key, k) => {
    const dates = ini.e.filter(e => e[2] === k).map(e => e[0]).filter((d): d is string => !!d);
    return { key, name: f.stages[key] ?? key, state: stepState(k, s), from: dates[0] ?? null, to: dates.at(-1) ?? null };
  });
}

/**
 * Three steps of a route to show in a row: the last one done, where it is now, what comes next. At the start: now and the two
 * after it; at the end: the last three.
 */
export function stepWindow<T>(steps: readonly T[], i: number): T[] {
  const start = Math.max(0, Math.min(i - 1, steps.length - 3));
  return steps.slice(start, start + 3);
}
