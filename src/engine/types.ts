export type Lang = 'en' | 'tr';
/** Built-in cases carry both languages; cases written in the studio may use one plain string. */
export type Text = string | { en: string; tr: string };

export type SettingValue = boolean | string;
export type Settings = Record<string, SettingValue>;

/** Conditions are plain data and are only ever interpreted, never executed. */
export type Condition =
  | { setting: string; equals: SettingValue }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

export const NODE_KINDS = ['person', 'device', 'app', 'website', 'server', 'cloud', 'thirdparty'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const PROTECTIONS = ['encrypted', 'plain', 'unknown', 'local'] as const;
export type Protection = (typeof PROTECTIONS)[number];
export type EdgeStatus = Protection | 'closed';

export const GLYPHS = ['circle', 'square', 'diamond', 'triangle', 'bar', 'cross'] as const;
export type Glyph = (typeof GLYPHS)[number];

export const EVENT_KINDS = ['user', 'setting', 'local', 'transfer', 'process', 'store'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export interface ScenarioNode {
  id: string;
  kind: NodeKind;
  label: Text;
  role: Text;
  x: number;
  y: number;
  sources?: string[];
}

export interface DataType {
  id: string;
  label: Text;
  glyph: Glyph;
}

export interface Setting {
  id: string;
  label: Text;
  description: Text;
  /** Present for multiple-choice settings, absent for on/off settings. */
  options?: { value: string; label: Text }[];
  default: SettingValue;
}

export interface Carry {
  type: string;
  when?: Condition;
  /** Whether the receiving node can read it. Default true. */
  readable?: boolean | Condition;
}

export interface Edge {
  id: string;
  from: string;
  to: string;
  label: Text;
  carries: Carry[];
  when?: Condition;
  protection: Protection;
  /** First matching rule replaces `protection`. */
  protectionRules?: { when: Condition; value: Protection }[];
  note?: Text;
  bend?: number;
}

export interface Trace {
  node: string;
  type: string;
  persistence: 'transient' | 'persistent';
  readable?: boolean | Condition;
}

export interface ScenarioEvent {
  id: string;
  time: string;
  kind: EventKind;
  title: Text;
  detail: Text;
  node?: string;
  edge?: string;
  when?: Condition;
  /** Events that must have happened earlier. The model's only event-to-event causality. */
  requires?: string[];
  set?: { setting: string; value: SettingValue };
  traces?: Trace[];
}

export interface Evidence {
  id: string;
  time: string;
  source: Text;
  title: Text;
  observation: Text;
  node: string;
  /** Event in the original timeline this card documents. */
  event?: string;
  /** Cards of stage n open once every card of the earlier stages is examined. */
  stage: number;
  supports: string[];
  contradicts: string[];
}

export interface Hypothesis {
  id: string;
  statement: Text;
  /** Each inner list is one sufficient combination of evidence. Empty: this case cannot confirm it. */
  supportedBy: string[][];
  contradictedBy: string[][];
  explain: { supported?: Text; contradicted?: Text; insufficient: Text };
}

export interface Relation {
  between: [string, string];
  why: Text;
}

export interface Outcome {
  id: string;
  label: Text;
  /** Works when at least one of these events happened. */
  anyOf: string[];
}

export interface InlineSource {
  id: string;
  title: string;
  url: string;
}

export interface Scenario {
  schemaVersion: 1;
  id: string;
  number: string;
  title: Text;
  description: Text;
  question: Text;
  topic: Text;
  minutes: number;
  difficulty: 1 | 2 | 3;
  nodes: ScenarioNode[];
  dataTypes: DataType[];
  settings: Setting[];
  edges: Edge[];
  events: ScenarioEvent[];
  evidence: Evidence[];
  relations: Relation[];
  hypotheses: Hypothesis[];
  outcomes: Outcome[];
  /** Registry ids, or inline entries in cases written by users. */
  sources: (string | InlineSource)[];
}

export interface Link {
  from: string;
  to: string;
}

/** An alternative decision. `forkAfter` is an event index; -1 means "from the very start". */
export interface Decision {
  forkAfter: number;
  changes: Settings;
}

export interface CaseProgress {
  examined: string[];
  links: Link[];
  positions: Record<string, { x: number; y: number }>;
  conclusion: string | null;
  note: string;
  decision: Decision;
}
