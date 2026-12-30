import { evaluate, resolveFlag, settingsIn } from './conditions';
import type { Edge, EdgeStatus, Scenario, Settings } from './types';

export function defaultSettings(scenario: Scenario): Settings {
  return Object.fromEntries(scenario.settings.map((s) => [s.id, s.default]));
}

export interface CarriedData {
  type: string;
  readable: boolean;
}

export interface EdgeState {
  id: string;
  open: boolean;
  status: EdgeStatus;
  carries: CarriedData[];
}

export function edgeState(edge: Edge, settings: Settings): EdgeState {
  const open = evaluate(edge.when, settings);
  const rule = edge.protectionRules?.find((r) => evaluate(r.when, settings));
  return {
    id: edge.id,
    open,
    status: open ? (rule?.value ?? edge.protection) : 'closed',
    carries: open
      ? edge.carries
          .filter((c) => evaluate(c.when, settings))
          .map((c) => ({ type: c.type, readable: resolveFlag(c.readable, settings) }))
      : [],
  };
}

export function edgeSettings(edge: Edge): string[] {
  return [
    ...new Set([
      ...settingsIn(edge.when),
      ...(edge.protectionRules ?? []).flatMap((r) => settingsIn(r.when)),
      ...edge.carries.flatMap((c) => [
        ...settingsIn(c.when),
        ...(typeof c.readable === 'object' ? settingsIn(c.readable) : []),
      ]),
    ]),
  ];
}

/** What a node is connected to, and what it can read, under the given settings. */
export function nodeView(scenario: Scenario, nodeId: string, settings: Settings) {
  const incoming = scenario.edges.filter((e) => e.to === nodeId);
  const outgoing = scenario.edges.filter((e) => e.from === nodeId);
  const access = new Map<string, boolean>();
  for (const edge of incoming)
    for (const { type, readable } of edgeState(edge, settings).carries)
      access.set(type, (access.get(type) ?? false) || readable);
  const own = scenario.events
    .filter((e) => e.node === nodeId && e.set)
    .map((e) => e.set!.setting);
  return {
    incoming,
    outgoing,
    access: [...access].map(([type, readable]) => ({ type, readable })),
    settings: [...new Set([...incoming, ...outgoing].flatMap(edgeSettings).concat(own))],
  };
}
