import { hasChanges } from '../../engine/branchEngine';
import { isUnlocked, judge } from '../../engine/evidenceEvaluator';
import type { CaseProgress, ScenarioNode, Scenario } from '../../engine/types';

export type NextStep =
  | { step: 'examine'; node: ScenarioNode }
  | { step: 'connect' | 'conclude' | 'reconsider' | 'decide' | 'compare' };

/** What moves this investigation forward, judged only from what has been done so far. */
export function nextStep(scenario: Scenario, progress: CaseProgress): NextStep {
  const card = scenario.evidence.find((e) => !progress.examined.includes(e.id) && isUnlocked(scenario, e, progress.examined));
  const solved = isSolved(scenario, progress);
  if (card && !solved) return { step: 'examine', node: scenario.nodes.find((n) => n.id === card.node)! };
  if (solved) return { step: hasChanges(progress.decision) ? 'compare' : 'decide' };
  if (progress.conclusion) return { step: 'reconsider' };
  return { step: progress.links.some((l) => scenario.hypotheses.some((h) => h.id === l.to)) ? 'conclude' : 'connect' };
}

export const isSolved = (scenario: Scenario, progress: CaseProgress): boolean =>
  !!progress.conclusion && !!judge(scenario, progress.links, progress.conclusion)?.accepted;

export const isBegun = (progress: CaseProgress): boolean =>
  progress.examined.length > 0 || progress.links.length > 0 || hasChanges(progress.decision);
