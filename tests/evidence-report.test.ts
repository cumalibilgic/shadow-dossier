import { describe, expect, it } from 'vitest';
import { emptyProgress } from '../src/data/progress';
import { SCENARIOS } from '../src/data/scenarios';
import { resolveSource } from '../src/data/sources';
import { evaluateHypothesis, isUnlocked, judge, linkMeaning, toggleLink } from '../src/engine/evidenceEvaluator';
import { buildReport, toMarkdown } from '../src/engine/reportGenerator';
import type { Hypothesis, Link } from '../src/engine/types';

const s = SCENARIOS[0];
const links = (h: string, ...cards: string[]): Link[] => cards.map((from) => ({ from, to: h }));

describe('hypothesis rules', () => {
  const h: Hypothesis = { id: 'H', statement: 'x', supportedBy: [['A', 'B'], ['C']], contradictedBy: [['D', 'E']], explain: { insufficient: '' } };
  it.each([
    [[], 'unexamined'], [['A'], 'insufficient'], [['Z'], 'insufficient'], [['A', 'B'], 'supported'],
    [['C'], 'supported'], [['D'], 'insufficient'], [['D', 'E'], 'contradicted'], [['A', 'B', 'D', 'E'], 'contradicted'],
  ])('%j is %s', (cards, status) => expect(evaluateHypothesis(h, cards).status).toBe(status));
});

describe('cases', () => {
  it('a closed permission alone is not enough to reject the location hypothesis', () => {
    expect(judge(s, links('H1', 'E1'), 'H1')!.evaluation.status).toBe('insufficient');
    expect(judge(s, links('H1', 'E1', 'E4'), 'H1')!.evaluation.status).toBe('contradicted');
  });
  it('a setting that allows something does not prove it happened', () => {
    expect(judge(s, links('H3', 'E2', 'E5'), 'H3')!.accepted).toBe(false);
    expect(judge(s, links('H3', 'E2', 'E6'), 'H3')!.accepted).toBe(true);
  });
  it('every case has one provable answer, one refutable and one that stays open', () => {
    for (const c of SCENARIOS) {
      const all = c.evidence.map((e) => e.id);
      const statuses = c.hypotheses.map((h) => evaluateHypothesis(h, all).status);
      expect(statuses.filter((x) => x === 'supported')).toHaveLength(1);
      expect(statuses).toContain('contradicted');
      expect(statuses).toContain('insufficient');
    }
  });
  it('opens evidence in stages', () => {
    const e4 = s.evidence.find((e) => e.id === 'E4')!;
    expect(isUnlocked(s, e4, ['E1', 'E2'])).toBe(false);
    expect(isUnlocked(s, e4, ['E1', 'E2', 'E3'])).toBe(true);
  });
  it('tells defined relations from coincidence', () => {
    expect(linkMeaning(s, { from: 'E6', to: 'E2' }).meaning).toBe('related');
    expect(linkMeaning(s, { from: 'E1', to: 'E6' }).meaning).toBe('unrelated');
    expect(linkMeaning(s, { from: 'E1', to: 'H4' }).meaning).toBe('neutral');
  });
  it('treats a link and its reverse as the same link', () => {
    expect(toggleLink([{ from: 'E1', to: 'E2' }], 'E2', 'E1')).toEqual([]);
  });
});

describe('report', () => {
  const progress = {
    ...emptyProgress(), examined: s.evidence.map((e) => e.id), links: links('H3', 'E2', 'E6'), conclusion: 'H3',
    note: 'See <img src=x> *now*', decision: { forkAfter: -1, changes: { regionGuess: false } },
  };
  it('contains every required part', () => {
    const r = buildReport(s, progress, 'en', resolveSource);
    expect(r.complete).toBe(true);
    expect(r.evidence).toHaveLength(6);
    expect(r.conclusion).toMatchObject({ status: 'supported', basedOn: ['E2', 'E6'] });
    expect(r.uncertain.join()).toContain('Someone Deniz knows');
    expect(r.originalPaths.length).toBeGreaterThan(4);
    expect(r.alternative!.settings).toEqual([{ name: 'Suggest region from connection', from: 'on', to: 'off' }]);
    expect(r.alternative!.effects.length).toBeGreaterThan(3);
    expect(r.sources).toHaveLength(s.sources.length);
    expect(JSON.parse(JSON.stringify(r))).toEqual(r);
  });
  it('writes Markdown in the chosen language and neutralises markup in notes', () => {
    const md = toMarkdown(buildReport(s, progress, 'tr', resolveSource));
    expect(md).toContain('# Shadow Dossier 001: Görünmez İz');
    expect(md).toContain('## Belirsiz kalan noktalar');
    expect(md).toContain('\\<img src=x\\> \\*now\\*');
  });
  it('works as an unfinished draft', () => {
    const r = buildReport(s, emptyProgress(), 'en', resolveSource);
    expect(r).toMatchObject({ complete: false, conclusion: null, alternative: null });
    expect(toMarkdown(r)).toContain('No conclusion was submitted.');
  });
  it('says so when several explanations are supported at once', () => {
    const twin = { ...s, hypotheses: s.hypotheses.map((h) => (h.id === 'H4' ? { ...h, supportedBy: [['E5']] } : h)) };
    const r = buildReport(twin, { ...progress, links: [...progress.links, ...links('H4', 'E5')] }, 'en', resolveSource);
    expect(r.uncertain[0]).toContain('supports 2 explanations');
  });
});
