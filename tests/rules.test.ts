import { describe, expect, it } from 'vitest';
import { emptyProgress, emptySaved, parseSaved } from '../src/data/progress';
import { SCENARIOS } from '../src/data/scenarios';
import { resolveSource, SOURCE_IDS } from '../src/data/sources';
import { runBranches } from '../src/engine/branchEngine';
import { changedEvents, compare, describeEffects } from '../src/engine/comparisonEngine';
import { nodeHistory, simulate, stateAt, type Run } from '../src/engine/eventEngine';
import { buildReport, toMarkdown } from '../src/engine/reportGenerator';
import { isHttpsUrl, LIMITS, validateScenario } from '../src/engine/scenarioValidator';
import type { Scenario } from '../src/engine/types';
import { focusOf } from '../src/features/comparison/focus';

const [weather, message, cookies] = SCENARIOS;
const at = (s: Scenario, id: string) => s.events.findIndex((e) => e.id === id);
const occurred = (run: Run, id: string) => run.results.some((r) => r.eventId === id && r.occurred);
const carried = (run: Run, edge: string, type: string) => run.results.some((r) => r.edge?.id === edge && r.edge.carries.some((c) => c.type === type));

/** Every fork, setting and value of every built-in case. */
function* decisions() {
  for (const s of SCENARIOS)
    for (let forkAfter = -1; forkAfter < s.events.length; forkAfter++)
      for (const setting of s.settings)
        for (const value of setting.options?.map((o) => o.value) ?? [true, false]) yield { s, setting: setting.id, decision: { forkAfter, changes: { [setting.id]: value } } };
}

describe('what really travelled', () => {
  it('keeps the contents of a finished transfer when a setting changes afterwards', () => {
    const run = simulate(message, { forkAfter: at(message, 'send'), changes: { e2ee: false } });
    const upload = stateAt(message, run, Infinity).edges.upload;
    expect(upload.carries).toContainEqual({ type: 'content', readable: true });
    expect(upload.moved).toContainEqual({ type: 'content', readable: false });
  });
  it('reports as moved only what some event carried, for every decision', () => {
    for (const { s, decision } of decisions()) {
      const run = simulate(s, decision);
      for (const edge of Object.values(stateAt(s, run, Infinity).edges)) {
        const uses = run.results.flatMap((r) => (r.edge?.id === edge.id ? [r.edge.carries] : []));
        expect(edge.moved).toEqual(uses.at(-1) ?? []);
      }
    }
  });
  it('separates what a node could receive from what it did receive', () => {
    const run = simulate(message, { forkAfter: at(message, 'summarise'), changes: { e2ee: false } });
    const service = nodeHistory(message, run, Infinity, 'service');
    expect(service.received).toContainEqual({ type: 'content', readable: false });
    expect(nodeHistory(message, run, -1, 'service')).toEqual({ received: [], sent: [], events: [] });
    expect(nodeHistory(weather, simulate(weather), Infinity, 'estimator')).toMatchObject({ received: [{ type: 'connection' }], sent: [{ type: 'region' }] });
  });
});

describe('case 001 shows only what it was sent', () => {
  it('for every decision', () => {
    for (const { s, decision } of decisions()) {
      if (s !== weather) continue;
      const run = simulate(s, decision);
      if (occurred(run, 'show-suggestion')) expect(carried(run, 'answer', 'region'), JSON.stringify(decision)).toBe(true);
      if (occurred(run, 'show-forecast')) expect(carried(run, 'request', 'city'), JSON.stringify(decision)).toBe(true);
    }
  });
});

describe('explanations', () => {
  it('lead from a decision to the result, for every decision that changes something', () => {
    for (const { s, setting, decision } of decisions()) {
      const { original, alternative } = runBranches(s, decision);
      for (const lang of ['en', 'tr'] as const)
        for (const e of describeEffects(s, original, alternative!, lang)) {
          const name = `${s.id} ${setting} ${JSON.stringify(decision)} ${e.id}`;
          expect(e.why.length, name).toBeGreaterThan(0);
          if (e.kind === 'outcomeKept') continue;
          expect(e.chain[0]?.role, name).toBe('decision');
          expect(e.chain.at(-1)?.role, name).toBe('result');
        }
    }
  });
  it('walk through every skipped event on the way', () => {
    const { original, alternative } = runBranches(weather, { forkAfter: -1, changes: { regionGuess: false } });
    const effect = describeEffects(weather, original, alternative!, 'en').find((e) => e.id === 'missing:show-suggestion')!;
    expect(effect.chain.map((c) => c.role)).toEqual(['decision', 'condition', 'event', 'event', 'result']);
  });
  it('do not claim an unchanged function was untouched when another event provides it', () => {
    const { original, alternative } = runBranches(weather, { forkAfter: -1, changes: { savedCity: false, regionGuess: false, location: 'precise' } });
    const effects = describeEffects(weather, original, alternative!, 'en');
    const forecast = effects.find((e) => e.id === 'outcome:forecast')!;
    expect(forecast.kind).toBe('outcomeKept');
    expect(forecast.why[0]).toContain('“Forecast for the phone’s location appears” provides it instead');
  });
  it('list lasting records found in both timelines', () => {
    const { original, alternative } = runBranches(cookies, { forkAfter: -1, changes: { external: false } });
    expect(compare(cookies, original, alternative!).keptTraces.map((x) => `${x.node}:${x.type}`)).toEqual(['site:page', 'sessions:session', 'meter:usage']);
  });
});

describe('stricter import rules', () => {
  const errors = (damage: (s: any) => void) => {
    const s: any = structuredClone(weather);
    damage(s);
    const r = validateScenario(s, SOURCE_IDS);
    return r.ok ? [] : r.errors;
  };
  it.each([
    ['a circular dependency', (s: any) => { s.events[0].requires = ['deny']; s.events[1].requires = ['open']; }, 'events[0].requires[0]', 'later one'],
    ['an event that needs itself', (s: any) => (s.events[0].requires = ['open']), 'events[0].requires[0]', 'later one'],
    ['a card that speaks for and against', (s: any) => (s.evidence[0].supports = ['H1']), 'evidence[0]', 'both for and against'],
    ['a fractional stage', (s: any) => (s.evidence[0].stage = 1.5), 'evidence[0].stage', 'whole number'],
    ['a translated source title', (s: any) => (s.sources = [{ id: 'x', title: { en: 'A', tr: 'B' }, url: 'https://a.example' }]), 'sources[0].title', 'one string'],
    ['a repeated source id', (s: any) => (s.sources = [1, 2].map(() => ({ id: 'x', title: 'A', url: 'https://a.example' }))), 'sources[1].id', 'used twice'],
    ['a link that hides its real host', (s: any) => (s.sources = [{ id: 'x', title: 'A', url: 'https://eff.org@evil.example/' }]), 'sources[0].url', 'https://'],
    ['too many references', (s: any) => (s.outcomes[0].anyOf = Array(LIMITS.items + 1).fill('open')), 'outcomes[0].anyOf', 'more than'],
    ['conditions nested too deeply', (s: any) => { let c: any = { setting: 'savedCity', equals: true }; for (let i = 0; i <= LIMITS.depth; i++) c = { not: c }; s.events[0].when = c; }, 'events[0].when', 'condition'],
  ])('reject %s', (_, damage, path, message) => {
    const found = errors(damage).find((e) => e.path.startsWith(path));
    expect(found?.message.en).toContain(message);
    expect(found?.message.tr).toBeTruthy();
  });
  it('survive values nested thousands of levels deep', () => {
    const nested = JSON.parse('['.repeat(100_000) + ']'.repeat(100_000));
    expect(errors((s) => (s.events[0].when = { setting: nested, equals: true })).length).toBeGreaterThan(0);
    expect(errors((s) => (s.events[1].set = { setting: nested, value: 'off' })).length).toBeGreaterThan(0);
  });
  it('never repeat long values from the file in a message', () => {
    const [e] = errors((s) => (s.edges[0].to = 'x'.repeat(5000)));
    expect(e.message.en.length).toBeLessThan(160);
  });
  it('accept ordinary https addresses only', () => {
    expect(['https://a.example/x?y=1', 'http://a.example', 'data:text/html,x', 'https://u:p@a.example'].map(isHttpsUrl)).toEqual([true, false, false, false]);
  });
  it('do not delete a case saved under older rules', () => {
    const old: any = structuredClone(weather);
    old.id = 'mine';
    old.evidence[0].supports = ['H1'];
    expect(parseSaved(JSON.stringify({ ...emptySaved(), custom: [old] })).custom).toHaveLength(1);
  });
});

describe('report contents', () => {
  const progress = {
    ...emptyProgress(), examined: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'], conclusion: 'H3',
    links: [{ from: 'E2', to: 'H3' }, { from: 'E6', to: 'H3' }, { from: 'E1', to: 'H1' }], decision: { forkAfter: -1, changes: { regionGuess: false } },
  };
  const report = buildReport(weather, progress, 'en', resolveSource);
  it('is versioned and separates supporting from contradicting cards', () => {
    expect(report.reportVersion).toBe(1);
    expect(report.conclusion).toMatchObject({ supporting: ['E2', 'E6'], contradicting: [] });
  });
  it('lists the original timeline, what stayed the same and the limits of the model', () => {
    expect(report.originalTimeline).toHaveLength(simulate(weather).results.filter((r) => r.occurred).length);
    expect(report.alternative!.effects.every((e) => !e.text.startsWith('Still works'))).toBe(true);
    expect(report.alternative!.unchanged).toContain('Still works: Seeing a forecast');
    expect(report.limitations).toHaveLength(4);
    for (const heading of ['Original timeline', 'What stayed the same', 'Limits of this model']) expect(toMarkdown(report)).toContain(heading);
  });
});

describe('what the drawings point at', () => {
  const run = (id: string, changes: Record<string, boolean | string>, forkAfter = -1) => {
    const scenario = SCENARIOS.find((s) => s.id === id)!;
    const original = simulate(scenario);
    return { scenario, original, alternative: simulate(scenario, { forkAfter, changes }) };
  };

  it('finds events that happen in both timelines but move or record other data', () => {
    const { original, alternative } = run('shadow-of-the-message', { e2ee: false });
    expect(changedEvents(original, original)).toEqual([]);
    for (const id of changedEvents(original, alternative)) {
      const [a, b] = [original, alternative].map((r) => r.results.find((x) => x.eventId === id)!);
      expect(a.occurred && b.occurred).toBe(true);
      expect([a.edge?.carries, a.edge?.status, a.traces]).not.toEqual([b.edge?.carries, b.edge?.status, b.traces]);
    }
    expect(changedEvents(original, alternative).length).toBeGreaterThan(0);
  });

  it('never marks anything before the decision as changed', () => {
    for (const s of SCENARIOS)
      for (const setting of s.settings)
        for (const value of setting.options?.map((o) => o.value) ?? [true, false])
          for (let fork = -1; fork < s.events.length; fork++) {
            const { original, alternative } = run(s.id, { [setting.id]: value }, fork);
            const early = changedEvents(original, alternative).filter((id) => s.events.findIndex((e) => e.id === id) <= fork);
            expect(early, `${s.id} ${setting.id} ${fork}`).toEqual([]);
          }
  });

  it('ties every event in a causal chain to a real event, and highlights where it sits', () => {
    const { scenario, original, alternative } = run('invisible-trace', { regionGuess: false });
    const effects = describeEffects(scenario, original, alternative, 'en');
    const steps = effects.flatMap((e) => e.chain.filter((s) => s.role === 'event').map((s) => [e, s] as const));
    expect(steps.length).toBeGreaterThan(0);
    for (const [effect, step] of steps) {
      const event = scenario.events.find((e) => e.id === step.event)!;
      const focus = focusOf(scenario, effect, event.id);
      expect(focus.marks).toEqual([event.id]);
      expect(focus.highlight).toEqual(event.edge ? { edge: event.edge } : { node: event.node });
    }
  });
});
