import type { Effect } from '../../engine/comparisonEngine';
import type { Scenario } from '../../engine/types';

export interface Focus {
  highlight?: { edge?: string; node?: string };
  /** Events to point at on the timeline. */
  marks: string[];
}

/** Where an effect, or one step of its causal chain, sits on the map and on the timeline. */
export function focusOf(scenario: Scenario, effect: Effect | undefined, step: string | null): Focus {
  if (!effect) return { marks: [] };
  const event = scenario.events.find((e) => e.id === (step ?? effect.event));
  if (step && event) return { marks: [step], highlight: event.edge ? { edge: event.edge } : { node: event.node } };
  return {
    highlight: { edge: effect.edge, node: effect.node ?? (effect.edge ? undefined : event?.node) },
    marks: event ? [event.id] : scenario.events.filter((e) => effect.edge && e.edge === effect.edge).map((e) => e.id),
  };
}
