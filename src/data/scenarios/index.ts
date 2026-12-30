import { validateScenario } from '../../engine/scenarioValidator';
import type { Scenario } from '../../engine/types';
import { SOURCE_IDS } from '../sources';

/** Every JSON file in this folder is a case. Adding a file is enough to add a case. */
const files = import.meta.glob<unknown>('./*.json', { eager: true, import: 'default' });

export const SCENARIOS: Scenario[] = Object.keys(files)
  .sort()
  .map((path) => {
    const result = validateScenario(files[path], SOURCE_IDS);
    if (!result.ok) throw new Error(`${path}: ${result.errors.map((e) => `${e.path} ${e.message.en}`).join('; ')}`);
    return result.scenario;
  });
