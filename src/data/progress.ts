import { emptyDecision } from '../engine/branchEngine';
import { validateScenario } from '../engine/scenarioValidator';
import type { CaseProgress, Lang, Link, Scenario, Settings } from '../engine/types';
import { SOURCE_IDS } from './sources';

export interface Saved {
  lang: Lang;
  /** null follows the system's reduced-motion preference. */
  motion: boolean | null;
  /** Whether the “next step” line is shown. */
  hints: boolean;
  cases: Record<string, CaseProgress>;
  custom: Scenario[];
  /** The case open in the studio, saved as it is typed. It may be unfinished. */
  draft: Scenario | null;
}

export const STORAGE_KEY = 'shadow-dossier:v1';

export const emptyProgress = (): CaseProgress => ({
  examined: [], links: [], positions: {}, conclusion: null, note: '', decision: emptyDecision(),
});

export const emptySaved = (): Saved => ({ lang: 'en', motion: null, hints: true, cases: {}, custom: [], draft: null });

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Rebuilds saved data field by field. Anything damaged falls back to its empty value. */
export function parseSaved(json: string | null): Saved {
  const saved = emptySaved();
  let raw: unknown;
  try {
    raw = JSON.parse(json ?? '');
  } catch {
    return saved;
  }
  if (!isObject(raw)) return saved;
  if (raw.lang === 'tr') saved.lang = 'tr';
  if (raw.hints === false) saved.hints = false;
  if (typeof raw.motion === 'boolean') saved.motion = raw.motion;
  if (Array.isArray(raw.custom))
    saved.custom = raw.custom.flatMap((s) => {
      // A case saved under older, looser rules is kept rather than silently deleted.
      const strict = validateScenario(s, SOURCE_IDS);
      const result = strict.ok ? strict : validateScenario(s, SOURCE_IDS, true);
      return result.ok ? [result.scenario] : [];
    });
  if (raw.draft) {
    const result = validateScenario(raw.draft, SOURCE_IDS, true);
    if (result.ok) saved.draft = result.scenario;
  }
  if (isObject(raw.cases))
    saved.cases = Object.fromEntries(Object.entries(raw.cases).filter(([, v]) => isObject(v)).map(([id, v]) => [id, parseProgress(v as Raw)]));
  return saved;
}

function parseProgress(raw: Raw): CaseProgress {
  const decision = isObject(raw.decision) ? raw.decision : {};
  const changes: Settings = {};
  if (isObject(decision.changes))
    for (const [k, v] of Object.entries(decision.changes)) if (typeof v === 'boolean' || typeof v === 'string') changes[k] = v;
  return {
    examined: strings(raw.examined),
    links: Array.isArray(raw.links) ? raw.links.filter((l): l is Link => isObject(l) && typeof l.from === 'string' && typeof l.to === 'string') : [],
    positions: isObject(raw.positions)
      ? Object.fromEntries(Object.entries(raw.positions).flatMap(([k, p]) => (isObject(p) && Number.isFinite(p.x) && Number.isFinite(p.y) ? [[k, { x: p.x as number, y: p.y as number }]] : [])))
      : {},
    conclusion: typeof raw.conclusion === 'string' ? raw.conclusion : null,
    note: typeof raw.note === 'string' ? raw.note : '',
    decision: { forkAfter: Number.isInteger(decision.forkAfter) ? (decision.forkAfter as number) : -1, changes },
  };
}

/** Drops references to things the case no longer contains, e.g. after a case was edited. */
export function fitProgress(p: CaseProgress, s: Scenario): CaseProgress {
  const evidence = new Set(s.evidence.map((e) => e.id));
  const hypotheses = new Set(s.hypotheses.map((h) => h.id));
  return {
    ...p,
    examined: [...new Set(p.examined)].filter((id) => evidence.has(id)),
    links: p.links.filter((l) => evidence.has(l.from) && (evidence.has(l.to) || hypotheses.has(l.to))),
    conclusion: p.conclusion && hypotheses.has(p.conclusion) ? p.conclusion : null,
    decision: {
      forkAfter: Math.max(-1, Math.min(p.decision.forkAfter, s.events.length - 1)),
      changes: Object.fromEntries(
        Object.entries(p.decision.changes).filter(([id, v]) => {
          const setting = s.settings.find((x) => x.id === id);
          return setting && (setting.options ? setting.options.some((o) => o.value === v) : typeof v === 'boolean');
        }),
      ),
    },
  };
}

/** Storage can be blocked, full or damaged. None of that may stop the app. */
export function loadSaved(storage: () => Storage = () => localStorage): Saved {
  try {
    return parseSaved(storage().getItem(STORAGE_KEY));
  } catch {
    return emptySaved();
  }
}

export function storeSaved(saved: Saved, storage: () => Storage = () => localStorage): boolean {
  try {
    storage().setItem(STORAGE_KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}
