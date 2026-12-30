import type { Evidence, Hypothesis, Link, Scenario, Text } from './types';

export type HypothesisStatus = 'unexamined' | 'insufficient' | 'supported' | 'contradicted';

export interface Evaluation {
  hypothesis: string;
  status: HypothesisStatus;
  /** The combination of cards that decided it. */
  decidedBy: string[];
  /** True when no combination in this case could ever confirm or refute it. */
  undecidable: boolean;
}

/** Contradiction wins over support: one solid counter-observation is enough to reject. */
export function evaluateHypothesis(hypothesis: Hypothesis, linked: string[]): Evaluation {
  const have = new Set(linked);
  const complete = (sets: string[][]) => sets.find((set) => set.length > 0 && set.every((id) => have.has(id)));
  const against = complete(hypothesis.contradictedBy);
  const infavour = complete(hypothesis.supportedBy);
  return {
    hypothesis: hypothesis.id,
    status: against ? 'contradicted' : infavour ? 'supported' : have.size ? 'insufficient' : 'unexamined',
    decidedBy: against ?? infavour ?? [],
    undecidable: !hypothesis.supportedBy.length && !hypothesis.contradictedBy.length,
  };
}

export function linkedEvidence(links: Link[], hypothesisId: string): string[] {
  return [...new Set(links.filter((l) => l.to === hypothesisId).map((l) => l.from))];
}

export function evaluateAll(scenario: Scenario, links: Link[]): Evaluation[] {
  return scenario.hypotheses.map((h) => evaluateHypothesis(h, linkedEvidence(links, h.id)));
}

export interface Verdict {
  accepted: boolean;
  evaluation: Evaluation;
  explanation: Text;
  /** Other hypotheses the linked evidence has not ruled out. */
  stillOpen: string[];
}

export function judge(scenario: Scenario, links: Link[], hypothesisId: string): Verdict | null {
  const hypothesis = scenario.hypotheses.find((h) => h.id === hypothesisId);
  if (!hypothesis) return null;
  const all = evaluateAll(scenario, links);
  const evaluation = all.find((e) => e.hypothesis === hypothesisId)!;
  const { explain } = hypothesis;
  return {
    accepted: evaluation.status === 'supported',
    evaluation,
    explanation:
      (evaluation.status === 'supported' && explain.supported) ||
      (evaluation.status === 'contradicted' && explain.contradicted) ||
      explain.insufficient,
    stillOpen: all.filter((e) => e.hypothesis !== hypothesisId && e.status !== 'contradicted').map((e) => e.hypothesis),
  };
}

export type LinkMeaning = 'supports' | 'contradicts' | 'context' | 'neutral' | 'related' | 'unrelated';

/** What the model says about a connection the investigator drew. */
export function linkMeaning(scenario: Scenario, link: Link): { meaning: LinkMeaning; why?: Text } {
  const evidence = scenario.evidence.find((e) => e.id === link.from);
  const hypothesis = scenario.hypotheses.find((h) => h.id === link.to);
  if (evidence && hypothesis) {
    if (evidence.contradicts.includes(hypothesis.id)) return { meaning: 'contradicts' };
    if (evidence.supports.includes(hypothesis.id)) return { meaning: 'supports' };
    const inRule = [...hypothesis.supportedBy, ...hypothesis.contradictedBy].flat().includes(evidence.id);
    return { meaning: inRule ? 'context' : 'neutral' };
  }
  const relation = scenario.relations.find((r) => r.between.includes(link.from) && r.between.includes(link.to));
  return relation ? { meaning: 'related', why: relation.why } : { meaning: 'unrelated' };
}

export function isUnlocked(scenario: Scenario, evidence: Evidence, examined: string[]): boolean {
  return scenario.evidence.every((e) => e.stage >= evidence.stage || examined.includes(e.id));
}

export function toggleLink(links: Link[], from: string, to: string): Link[] {
  const same = (l: Link) => (l.from === from && l.to === to) || (l.from === to && l.to === from);
  return links.some(same) ? links.filter((l) => !same(l)) : [...links, { from, to }];
}
