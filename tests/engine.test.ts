import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../src/data/scenarios';
import { emptyDecision, hasChanges, originalCourse, runBranches, withChange, withFork, withoutChange } from '../src/engine/branchEngine';
import { compare, courseText, describeEffects, explainAbsence } from '../src/engine/comparisonEngine';
import { evaluate, unmet } from '../src/engine/conditions';
import { simulate, stateAt } from '../src/engine/eventEngine';
import { defaultSettings, edgeState, nodeView } from '../src/engine/scenarioEngine';
import type { Scenario, Settings } from '../src/engine/types';

const get = (id: string) => SCENARIOS.find((s) => s.id === id)!;
const weather = get('invisible-trace');
const message = get('shadow-of-the-message');
const cookies = get('cookie-forest');
const happened = (s: Scenario, changes: Settings = {}, forkAfter = -1) =>
  simulate(s, { forkAfter, changes }).results.filter((r) => r.occurred).map((r) => r.eventId);
const edge = (s: Scenario, id: string, changes: Settings = {}) =>
  edgeState(s.edges.find((e) => e.id === id)!, { ...defaultSettings(s), ...changes });
const reads = (s: Scenario, id: string, type: string, changes: Settings = {}) =>
  edge(s, id, changes).carries.find((c) => c.type === type)?.readable;

describe('conditions', () => {
  const settings = { a: true, b: 'x' };
  it('evaluates nested data without running code', () => {
    expect(evaluate({ all: [{ setting: 'a', equals: true }, { not: { setting: 'b', equals: 'y' } }] }, settings)).toBe(true);
    expect(evaluate({ any: [{ setting: 'a', equals: false }, { setting: 'b', equals: 'y' }] }, settings)).toBe(false);
    expect(evaluate(undefined, settings)).toBe(true);
  });
  it('names exactly the requirements that fail', () => {
    expect(unmet({ all: [{ setting: 'a', equals: true }, { setting: 'b', equals: 'y' }] }, settings)).toEqual([{ setting: 'b', value: 'y', negated: false }]);
    expect(unmet({ not: { setting: 'b', equals: 'x' } }, settings)).toEqual([{ setting: 'b', value: 'x', negated: true }]);
    expect(unmet({ not: { setting: 'b', equals: 'y' } }, settings)).toEqual([]);
  });
  it('keeps "any one of these" apart from "all of these"', () => {
    const no = (setting: string, value: string | boolean) => ({ setting, value, negated: false });
    const a = { setting: 'a', equals: false };
    const b = { setting: 'b', equals: 'y' };
    expect(unmet({ any: [a, b] }, settings)).toEqual([{ oneOf: [no('a', false), no('b', 'y')] }]);
    expect(unmet({ any: [{ all: [a, b] }, b] }, settings)).toEqual([{ oneOf: [{ allOf: [no('a', false), no('b', 'y')] }, no('b', 'y')] }]);
    expect(unmet({ not: { all: [{ setting: 'a', equals: true }, { setting: 'b', equals: 'x' }] } }, settings)).toMatchObject([{ oneOf: [{ negated: true }, { negated: true }] }]);
  });
});

describe('defaults and settings', () => {
  it('starts from the scenario defaults', () => {
    expect(defaultSettings(weather)).toEqual({ location: 'approximate', savedCity: true, regionGuess: true });
  });
  it('is deterministic and leaves the scenario untouched', () => {
    const copy = structuredClone(message);
    const decision = { forkAfter: 2, changes: { analytics: false } };
    expect(simulate(message, decision)).toEqual(simulate(message, decision));
    expect(message).toEqual(copy);
  });
  it('closes a connection when its condition fails', () => {
    expect(edge(cookies, 'measure').status).toBe('encrypted');
    expect(edge(cookies, 'measure', { analytics: false })).toMatchObject({ open: false, status: 'closed', carries: [] });
  });
});

describe('case 001', () => {
  it('original: no device location is read, the estimate causes the suggestion', () => {
    const ids = happened(weather);
    expect(ids).not.toContain('read-location');
    expect(ids).not.toContain('send-location');
    expect(ids).toContain('show-suggestion');
  });
  it('without the region setting the suggestion disappears and the forecast stays', () => {
    const ids = happened(weather, { regionGuess: false });
    expect(ids).not.toContain('show-suggestion');
    expect(ids).toContain('send-answer');
  });
  it('asks for a city only when every source is off', () => {
    expect(happened(weather, { regionGuess: false, savedCity: false })).toContain('ask-city');
    expect(happened(weather, { regionGuess: false })).not.toContain('ask-city');
  });
});

describe('case 002: encryption states', () => {
  it('with end-to-end encryption the service carries but cannot read the content', () => {
    expect(reads(message, 'upload', 'content')).toBe(false);
    expect(reads(message, 'upload', 'metadata')).toBe(true);
    expect(nodeView(message, 'service', defaultSettings(message)).access).toContainEqual({ type: 'content', readable: false });
    expect(happened(message)).not.toContain('scan');
  });
  it('without it the service can read, though the transfer is still encrypted', () => {
    expect(reads(message, 'upload', 'content', { e2ee: false })).toBe(true);
    expect(edge(message, 'upload', { e2ee: false }).status).toBe('encrypted');
    expect(happened(message, { e2ee: false })).toContain('scan');
  });
  it('treats backup encryption separately from message encryption', () => {
    expect(reads(message, 'copy', 'content', { e2ee: true, backupLock: false })).toBe(true);
    expect(reads(message, 'copy', 'content', { e2ee: false, backupLock: true })).toBe(false);
  });
  it('separates transient processing from lasting storage', () => {
    const run = simulate(message, { forkAfter: -1, changes: { keepMetadata: false } });
    const route = message.events.findIndex((e) => e.id === 'route');
    expect(stateAt(message, run, route).transient).toMatchObject([{ node: 'service', type: 'metadata' }]);
    const end = stateAt(message, run, message.events.length - 1);
    expect(end.persistent.some((t) => t.node === 'service')).toBe(false);
    expect(run.results.find((r) => r.eventId === 'read-message')!.occurred).toBe(true);
  });
});

describe('case 003: HTTPS and cookies', () => {
  it('HTTPS hides the page from the network but never from the site', () => {
    expect(reads(cookies, 'path', 'page')).toBe(false);
    expect(reads(cookies, 'path', 'connection')).toBe(true);
    expect(reads(cookies, 'path', 'page', { https: false })).toBe(true);
    expect(reads(cookies, 'get', 'page')).toBe(true);
    expect(edge(cookies, 'get', { https: false }).status).toBe('plain');
  });
  it('session cookies never reach third parties and are not needed for the map', () => {
    for (const id of ['measure', 'load']) expect(edge(cookies, id).carries.map((c) => c.type)).not.toContain('session');
    expect(happened(cookies, { session: false })).toContain('map-log');
  });
  it('external content is what opens the extra connection', () => {
    expect(happened(cookies, { external: false })).not.toContain('map-log');
  });
});

describe('time machine', () => {
  const original = simulate(weather);
  it('returns to the state of any earlier moment', () => {
    expect(stateAt(weather, original, -1).settings.location).toBe('approximate');
    expect(stateAt(weather, original, 0).edges.gps.open).toBe(true);
    expect(stateAt(weather, original, 1).edges.gps.open).toBe(false);
    const end = stateAt(weather, original, 99);
    const back = stateAt(weather, original, 1);
    expect(end.edges.lookup.uses).toBe(1);
    expect(back.edges.lookup.uses).toBe(0);
    expect(stateAt(weather, original, 99)).toEqual(end);
  });
  it('marks only the connection used at this moment as current', () => {
    const i = weather.events.findIndex((e) => e.id === 'lookup-region');
    const current = Object.values(stateAt(weather, original, i).edges).filter((e) => e.current);
    expect(current.map((e) => e.id)).toEqual(['lookup']);
  });
});

describe('alternative branches', () => {
  it('keeps everything up to the fork identical, for every case, fork point and setting', () => {
    for (const s of SCENARIOS) {
      const original = simulate(s);
      const snapshot = structuredClone(original);
      for (const setting of s.settings)
        for (const value of setting.options?.map((o) => o.value) ?? [true, false])
          for (let forkAfter = -1; forkAfter < s.events.length; forkAfter++) {
            const alternative = simulate(s, { forkAfter, changes: { [setting.id]: value } });
            for (let i = 0; i <= forkAfter; i++) {
              expect(alternative.results[i].occurred).toBe(original.results[i].occurred);
              expect(alternative.results[i].edge).toEqual(original.results[i].edge);
              expect(alternative.results[i].traces).toEqual(original.results[i].traces);
            }
          }
      expect(original).toEqual(snapshot);
      expect(simulate(s)).toEqual(snapshot);
    }
  });
  it('does not undo what happened before the fork', () => {
    const log = message.events.findIndex((e) => e.id === 'log');
    expect(happened(message, { keepMetadata: false }, log)).toContain('log');
    expect(happened(message, { keepMetadata: false }, log - 1)).not.toContain('log');
  });
  it('a changed decision outlives a later event that would have reversed it', () => {
    const run = simulate(weather, { forkAfter: -1, changes: { location: 'precise' } });
    expect(run.results[1].reason).toEqual({ type: 'superseded', setting: 'location' });
    expect(happened(weather, { location: 'precise' })).toEqual(expect.arrayContaining(['read-location', 'send-location', 'show-nearby']));
  });
  it('choosing the original value again removes the change', () => {
    const original = simulate(weather);
    const changed = withChange(emptyDecision(), original, 'regionGuess', false);
    expect(runBranches(weather, changed).alternative).not.toBeNull();
    const reverted = withChange(changed, original, 'regionGuess', true);
    expect(reverted.changes).toEqual({});
    expect(runBranches(weather, reverted).alternative).toBeNull();
  });
});

describe('decisions are measured from the moment they take effect', () => {
  const original = simulate(weather);
  const deny = weather.events.findIndex((e) => e.id === 'deny');
  const start = emptyDecision();
  const off = withChange(start, original, 'location', 'off');

  it('reads the original course from the fork', () => {
    expect(originalCourse(original, 'location', -1)).toEqual([{ value: 'approximate', event: null }, { value: 'off', event: 'deny' }]);
    expect(originalCourse(original, 'location', deny)).toEqual([{ value: 'off', event: null }]);
  });
  it('keeps a value that equals the final state but differs at the fork', () => {
    expect(off.changes).toEqual({ location: 'off' });
    const { alternative } = runBranches(weather, off);
    expect(alternative!.initial.location).toBe('off');
    expect(stateAt(weather, alternative!, 0).edges.gps.open).toBe(false);
    expect(stateAt(weather, original, 0).edges.gps.open).toBe(true);
  });
  it('keeps the fork value too when the original would change it later', () => {
    const hold = withChange(start, original, 'location', 'approximate');
    expect(hold.changes).toEqual({ location: 'approximate' });
    const { alternative } = runBranches(weather, hold);
    expect(alternative!.results.at(-1)!.settings.location).toBe('approximate');
    expect(happened(weather, hold.changes)).toContain('read-location');
  });
  it('suppresses every later event that sets the decided setting, and only those', () => {
    for (const value of ['off', 'approximate', 'precise']) {
      const run = simulate(weather, { forkAfter: -1, changes: { location: value } });
      expect(run.results[deny]).toMatchObject({ occurred: false, reason: { type: 'superseded', setting: 'location' } });
    }
    expect(simulate(weather, { forkAfter: -1, changes: { savedCity: false } }).results[deny].occurred).toBe(true);
    expect(simulate(weather, { forkAfter: deny, changes: { location: 'precise' } }).results[deny].occurred).toBe(true);
  });
  it('moving a decision keeps the choice and recomputes from the new moment', () => {
    const later = withFork(off, deny);
    expect(later.changes).toEqual(off.changes);
    const { alternative } = runBranches(weather, later);
    expect(alternative!.results.map((r) => r.occurred)).toEqual(original.results.map((r) => r.occurred));
    expect(withFork(later, -1)).toEqual(off);
    expect(simulate(weather, withFork(later, -1)).results[deny].occurred).toBe(false);
    // Chosen at the later moment, "off" is simply what happened.
    expect(withChange(withFork(start, deny), original, 'location', 'off').changes).toEqual({});
  });
  it('restores the original behaviour', () => {
    const restored = withoutChange(off, 'location');
    expect(hasChanges(restored)).toBe(false);
    expect(runBranches(weather, restored).alternative).toBeNull();
    expect(simulate(weather, restored).results).toEqual(original.results);
  });
  it('compares against the value at the fork, not at the end', () => {
    const { alternative } = runBranches(weather, off);
    const [change] = compare(weather, original, alternative!).changedSettings;
    expect(change.from[0].value).toBe('approximate');
    expect(courseText(weather, 'location', change.from, 'en')).toBe('Approximate, then Off (09:01)');
    expect(compare(weather, original, alternative!).missingEvents).toEqual(['deny']);
  });
  it('says "or" when any one source would have been enough', () => {
    const run = simulate(weather, { forkAfter: -1, changes: { savedCity: false, regionGuess: false } });
    const [why] = explainAbsence(weather, run, 'fetch-forecast', 'en');
    expect(why).toContain(' or ');
    expect(why).not.toContain(' and ');
    expect(explainAbsence(weather, run, 'fetch-forecast', 'tr')[0]).toContain(' veya ');
  });
});

describe('comparison and butterfly effect', () => {
  const diff = (s: Scenario, changes: Settings) => {
    const { original, alternative } = runBranches(s, { forkAfter: -1, changes });
    return { c: compare(s, original, alternative!), effects: describeEffects(s, original, alternative!, 'en'), alternative: alternative! };
  };
  it('analytics off: the report is gone, delivery continues', () => {
    const { c } = diff(message, { analytics: false });
    expect(c.missingEvents).toEqual(['usage']);
    expect(c.closedPaths).toEqual(['report']);
    expect(c.newEvents).toEqual([]);
    expect(c.outcomes).toContainEqual({ id: 'delivery', before: true, after: true });
    expect(c.goneTraces).toMatchObject([{ node: 'analyst', type: 'usage' }]);
  });
  it('reports protection changes on a path that stays in use', () => {
    const { c } = diff(cookies, { https: false });
    expect(c.alteredPaths.find((p) => p.edge === 'path')).toMatchObject({ from: 'encrypted', to: 'plain', exposed: ['page'] });
    expect(c.outcomes).toContainEqual({ id: 'signed-in', before: true, after: false });
  });
  it('tells changed contents from changed protection', () => {
    const { c, effects } = diff(weather, { regionGuess: false });
    expect(c.alteredPaths.find((p) => p.edge === 'show')).toMatchObject({ dropped: ['region'], sealed: [], exposed: [] });
    expect(effects.find((e) => e.id === 'altered:show')!.text).toContain('different contents');
    expect(c.outcomes).toContainEqual({ id: 'forecast', before: true, after: true });
  });
  it('follows a missing event back to the setting that caused it', () => {
    const { alternative } = diff(weather, { regionGuess: false });
    const why = explainAbsence(weather, alternative, 'show-suggestion', 'en');
    expect(why[0]).toContain('Estimator answers');
    expect(why.at(-1)).toContain('Suggest region from connection');
  });
  it('explains every effect in both languages, for every single change', () => {
    for (const s of SCENARIOS)
      for (const setting of s.settings)
        for (const value of setting.options?.map((o) => o.value) ?? [true, false])
          for (const lang of ['en', 'tr'] as const) {
            const { original, alternative } = runBranches(s, withChange(emptyDecision(), simulate(s), setting.id, value));
            if (!alternative) continue;
            const effects = describeEffects(s, original, alternative, lang);
            expect(new Set(effects.map((e) => e.id)).size).toBe(effects.length);
            for (const e of effects) expect(e.why.length, `${s.id} ${setting.id}=${value} ${e.id}`).toBeGreaterThan(0);
          }
  });
});
