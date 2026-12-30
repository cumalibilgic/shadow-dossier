import type { Condition, Settings, SettingValue } from './types';

export function evaluate(condition: Condition | undefined, settings: Settings): boolean {
  if (!condition) return true;
  if ('setting' in condition) return settings[condition.setting] === condition.equals;
  if ('all' in condition) return condition.all.every((c) => evaluate(c, settings));
  if ('any' in condition) return condition.any.some((c) => evaluate(c, settings));
  return !evaluate(condition.not, settings);
}

export interface Requirement {
  setting: string;
  value: SettingValue;
  /** True when the setting must NOT have this value. */
  negated: boolean;
}

/** Requirements that are not met. `oneOf` needs any single entry, `allOf` needs every entry. */
export type Unmet = Requirement | { oneOf: Unmet[] } | { allOf: Unmet[] };

/** What keeps a condition from holding; every entry of the list is needed. Empty when it holds. */
export function unmet(condition: Condition | undefined, settings: Settings, negated = false): Unmet[] {
  if (!condition || evaluate(condition, settings) !== negated) return [];
  if ('setting' in condition) return [{ setting: condition.setting, value: condition.equals, negated }];
  if ('not' in condition) return unmet(condition.not, settings, !negated);
  const parts = ('all' in condition ? condition.all : condition.any).map((c) => unmet(c, settings, negated));
  // "all" must hold in full; "not any" likewise. "any" and "not all" need just one part.
  if ('all' in condition !== negated) return parts.flat();
  const options = parts.flatMap((p): Unmet[] => (p.length > 1 ? [{ allOf: p }] : p));
  return options.length > 1 ? [{ oneOf: options }] : options;
}

export function settingsIn(condition: Condition | undefined): string[] {
  if (!condition) return [];
  if ('setting' in condition) return [condition.setting];
  if ('not' in condition) return settingsIn(condition.not);
  return ('all' in condition ? condition.all : condition.any).flatMap(settingsIn);
}

export function resolveFlag(flag: boolean | Condition | undefined, settings: Settings): boolean {
  return typeof flag === 'object' ? evaluate(flag, settings) : flag !== false;
}
