import { evaluate, resolveFlag, unmet, type Unmet } from './conditions';
import { defaultSettings, edgeState, type EdgeState } from './scenarioEngine';
import type { Decision, Scenario, Settings, Trace } from './types';

export type SkipReason =
  | { type: 'setting'; unmet: Unmet[] }
  | { type: 'dependency'; missing: string[] }
  | { type: 'superseded'; setting: string };

export interface ResolvedTrace extends Omit<Trace, 'readable'> {
  readable: boolean;
  event: string;
}

export interface EventResult {
  eventId: string;
  index: number;
  occurred: boolean;
  reason?: SkipReason;
  /** The connection exactly as it was when the event used it. */
  edge?: EdgeState;
  traces: ResolvedTrace[];
  /** Settings in force right after this moment. */
  settings: Settings;
}

export interface Run {
  decision: Decision | null;
  initial: Settings;
  results: EventResult[];
}

/**
 * Plays the scenario once. Pure: the same scenario and decision always give the same run.
 * With a decision, everything up to and including `forkAfter` happens exactly as in the
 * original; from there on the changed settings stay as chosen, so later events that set
 * them are superseded, even when they would have arrived at the same value.
 */
export function simulate(scenario: Scenario, decision: Decision | null = null): Run {
  const changes = decision?.changes ?? {};
  const forkAfter = decision?.forkAfter ?? Infinity;
  let settings = defaultSettings(scenario);
  if (forkAfter < 0) settings = { ...settings, ...changes };
  const initial = settings;
  const occurred = new Set<string>();

  const results = scenario.events.map((event, index): EventResult => {
    const forked = index > forkAfter;
    const edge = event.edge ? scenario.edges.find((e) => e.id === event.edge) : undefined;
    const missing = (event.requires ?? []).filter((id) => !occurred.has(id));
    const blocked = [...unmet(event.when, settings), ...unmet(edge?.when, settings)];

    let reason: SkipReason | undefined;
    if (forked && event.set && Object.hasOwn(changes, event.set.setting))
      reason = { type: 'superseded', setting: event.set.setting };
    else if (!evaluate(event.when, settings) || !evaluate(edge?.when, settings))
      reason = { type: 'setting', unmet: dedupe(blocked) };
    else if (missing.length) reason = { type: 'dependency', missing };

    const before = settings;
    if (!reason) {
      occurred.add(event.id);
      if (event.set) settings = { ...settings, [event.set.setting]: event.set.value };
    }
    if (index === forkAfter) settings = { ...settings, ...changes };

    return {
      eventId: event.id,
      index,
      occurred: !reason,
      reason,
      edge: !reason && edge ? edgeState(edge, before) : undefined,
      traces: reason
        ? []
        : (event.traces ?? []).map((t) => ({ ...t, readable: resolveFlag(t.readable, before), event: event.id })),
      settings,
    };
  });
  return { decision, initial, results };
}

function dedupe(list: Unmet[]): Unmet[] {
  const seen = new Set<string>();
  return list.filter((r) => {
    const key = JSON.stringify(r);
    return !seen.has(key) && seen.add(key);
  });
}

export interface EdgeMoment extends EdgeState {
  uses: number;
  current: boolean;
}

export interface Moment {
  cursor: number;
  settings: Settings;
  edges: Record<string, EdgeMoment>;
  current: EventResult | null;
  /** Kept data accumulates; transient data exists only at the moment it is handled. */
  persistent: ResolvedTrace[];
  transient: ResolvedTrace[];
}

/** The state of the world right after event `cursor` (-1 is before anything happened). */
export function stateAt(scenario: Scenario, run: Run, cursor: number): Moment {
  const at = Math.max(-1, Math.min(cursor, run.results.length - 1));
  const past = run.results.slice(0, at + 1).filter((r) => r.occurred);
  const current = at >= 0 ? run.results[at] : null;
  const settings = current ? current.settings : run.initial;
  const edges = Object.fromEntries(
    scenario.edges.map((edge): [string, EdgeMoment] => {
      const isCurrent = current?.edge?.id === edge.id;
      return [
        edge.id,
        {
          // While an event is being shown, its connection is shown as that event used it.
          ...(isCurrent ? current!.edge! : edgeState(edge, settings)),
          uses: past.filter((r) => r.edge?.id === edge.id).length,
          current: isCurrent,
        },
      ];
    }),
  );
  return {
    cursor: at,
    settings,
    edges,
    current,
    persistent: past.flatMap((r) => r.traces).filter((t) => t.persistence === 'persistent'),
    transient: current?.traces.filter((t) => t.persistence === 'transient') ?? [],
  };
}
