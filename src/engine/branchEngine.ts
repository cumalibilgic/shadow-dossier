import { simulate, type Run } from './eventEngine';
import type { Decision, Scenario, SettingValue } from './types';

export const emptyDecision = (): Decision => ({ forkAfter: -1, changes: {} });

export const hasChanges = (decision: Decision): boolean => Object.keys(decision.changes).length > 0;

export interface CourseStep {
  value: SettingValue;
  /** The event that brought this value about; null for the value in force at the fork. */
  event: string | null;
}

/**
 * What the original timeline does with a setting from the fork onwards: the value in force
 * at that moment, then every later change. This is what an alternative decision departs from.
 */
export function originalCourse(original: Run, setting: string, forkAfter: number): CourseStep[] {
  const at = forkAfter < 0 ? original.initial : original.results[forkAfter].settings;
  const course: CourseStep[] = [{ value: at[setting], event: null }];
  for (const r of original.results.slice(forkAfter + 1)) {
    const value = r.settings[setting];
    if (value !== course.at(-1)!.value) course.push({ value, event: r.eventId });
  }
  return course;
}

/** Leaves a setting to follow the original timeline again. */
export function withoutChange(decision: Decision, setting: string): Decision {
  const { [setting]: _, ...changes } = decision.changes;
  return { ...decision, changes };
}

/**
 * Returns a new decision. A choice is dropped only if the original has that value at the fork
 * and never changes it afterwards; otherwise holding the value is itself a different decision.
 */
export function withChange(decision: Decision, original: Run, setting: string, value: SettingValue): Decision {
  const course = originalCourse(original, setting, decision.forkAfter);
  if (course.length === 1 && course[0].value === value) return withoutChange(decision, setting);
  return { ...decision, changes: { ...decision.changes, [setting]: value } };
}

/** Moves a decision in time. The choices themselves are kept. */
export const withFork = (decision: Decision, forkAfter: number): Decision => ({ ...decision, forkAfter });

export interface Branches {
  original: Run;
  alternative: Run | null;
}

/** Runs both timelines independently; the alternative never touches the original. */
export function runBranches(scenario: Scenario, decision: Decision): Branches {
  return {
    original: simulate(scenario),
    alternative: hasChanges(decision) ? simulate(scenario, decision) : null,
  };
}
