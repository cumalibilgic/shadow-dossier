import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONCEPTS } from '../src/data/concepts';
import { emptySaved, fitProgress, emptyProgress, loadSaved, parseSaved, storeSaved } from '../src/data/progress';
import { SCENARIOS } from '../src/data/scenarios';
import { SOURCES, SOURCE_IDS } from '../src/data/sources';
import { simulate } from '../src/engine/eventEngine';
import { isHttpsUrl, LIMITS, parseScenario, validateScenario } from '../src/engine/scenarioValidator';

const base = () => structuredClone(SCENARIOS[0]) as any;
const errorsOf = (raw: unknown) => {
  const r = validateScenario(raw, SOURCE_IDS);
  return r.ok ? [] : r.errors;
};

describe('built-in cases', () => {
  it('are three, with unique ids', () => {
    expect(SCENARIOS.map((s) => s.number)).toEqual(['001', '002', '003']);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(3);
  });
  it('survive export and import unchanged', () => {
    for (const s of SCENARIOS) expect(parseScenario(JSON.stringify(s), SOURCE_IDS)).toEqual({ ok: true, scenario: s });
  });
  it('have both languages everywhere', () => {
    const walk = (v: unknown, path: string): void => {
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === 'object')
        for (const [k, x] of Object.entries(v)) {
          if (['title', 'description', 'label', 'role', 'detail', 'observation', 'statement', 'why', 'note'].includes(k)) expect(x, `${path}.${k}`).toMatchObject({ en: expect.any(String), tr: expect.any(String) });
          walk(x, `${path}.${k}`);
        }
    };
    for (const s of SCENARIOS) walk({ ...s, sources: [] }, s.id);
  });
  it('evidence only documents events that happened in the original timeline', () => {
    for (const s of SCENARIOS) {
      const run = simulate(s);
      for (const e of s.evidence.filter((x) => x.event)) {
        const i = s.events.findIndex((x) => x.id === e.event);
        expect(run.results[i].occurred, `${s.id} ${e.id}`).toBe(true);
        expect(s.events[i].time, `${s.id} ${e.id}`).toBe(e.time);
      }
    }
  });
  it('every node is connected and every connection is used by some event', () => {
    for (const s of SCENARIOS) {
      for (const n of s.nodes) expect(s.edges.some((e) => e.from === n.id || e.to === n.id), n.id).toBe(true);
      for (const e of s.edges) expect(s.events.some((x) => x.edge === e.id), `${s.id} ${e.id}`).toBe(true);
    }
  });
});

describe('documentation', () => {
  it('ships an example case that the validator accepts and the engine can play', () => {
    const r = parseScenario(readFileSync('docs/example-case.json', 'utf8'), SOURCE_IDS);
    expect(r.ok ? [] : r.errors).toEqual([]);
    if (r.ok) expect(simulate(r.scenario).results.every((x) => x.occurred)).toBe(true);
  });
  it('states the limits the validator applies', () => {
    const text = readFileSync('docs/scenario-format.md', 'utf8');
    expect(text).toContain(`${LIMITS.fileBytes / 1024} KB, a list up to ${LIMITS.items} items, a text up to ${LIMITS.text} characters, and conditions ${LIMITS.depth} levels`);
  });
});

describe('import validation', () => {
  it('rejects broken JSON, wrong shapes and oversized files with a readable message', () => {
    for (const text of ['{', '[]', '"x"', 'null', ' '.repeat(LIMITS.fileBytes + 1)]) {
      const r = parseScenario(text);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors[0].message.tr).toBeTruthy();
    }
  });
  it.each([
    ['a dangling node', (s: any) => (s.edges[0].to = 'nowhere'), 'edges[0].to'],
    ['a duplicate id', (s: any) => (s.nodes[1].id = s.nodes[0].id), 'nodes[1].id'],
    ['an unknown setting in a condition', (s: any) => (s.edges[1].when = { setting: 'ghost', equals: true }), 'edges[1].when'],
    ['code instead of a condition', (s: any) => (s.edges[1].when = 'alert(1)'), 'edges[1].when'],
    ['an impossible setting value', (s: any) => (s.events[1].set.value = 'sometimes'), 'events[1].set'],
    ['a dependency on a later event', (s: any) => (s.events[0].requires = ['show-suggestion']), 'events[0].requires[0]'],
    ['events out of order', (s: any) => (s.events[1].time = '08:00'), 'events[1].time'],
    ['a javascript: link', (s: any) => (s.sources = [{ id: 'x', title: 'x', url: 'javascript:alert(1)' }]), 'sources[0].url'],
    ['a reserved id', (s: any) => (s.nodes[0].id = 'constructor'), 'nodes[0].id'],
    ['a missing title', (s: any) => delete s.title, 'title'],
  ])('rejects %s', (_, damage, path) => {
    const s = base();
    damage(s);
    expect(errorsOf(s).map((e) => e.path)).toContain(path);
  });
  it('drops fields it does not know', () => {
    const r = validateScenario({ ...base(), onload: 'x' }, SOURCE_IDS);
    expect(r.ok && 'onload' in r.scenario).toBe(false);
  });
});

describe('saved progress', () => {
  it('falls back safely when storage is damaged, blocked or full', () => {
    for (const bad of [null, '', '{', '[]', '5', '{"cases":7,"custom":{},"lang":"xx"}']) expect(parseSaved(bad)).toEqual(emptySaved());
    const blocked = () => { throw new Error('blocked'); };
    expect(loadSaved(blocked)).toEqual(emptySaved());
    expect(storeSaved(emptySaved(), blocked)).toBe(false);
  });
  it('keeps the good parts of partly damaged data', () => {
    const saved = parseSaved(JSON.stringify({ lang: 'tr', cases: { a: { examined: ['E1', 4], links: [{ from: 'E1' }], decision: { forkAfter: 'x', changes: { s: {} } } }, b: 1 }, custom: [{}, SCENARIOS[1]] }));
    expect(saved.lang).toBe('tr');
    expect(saved.cases).toEqual({ a: { ...emptyProgress(), examined: ['E1'] } });
    expect(saved.custom).toEqual([SCENARIOS[1]]);
  });
  it('drops references the case does not contain', () => {
    const p = fitProgress({ ...emptyProgress(), examined: ['E1', 'X'], links: [{ from: 'X', to: 'H1' }], conclusion: 'H9', decision: { forkAfter: 99, changes: { location: 'moon', regionGuess: false } } }, SCENARIOS[0]);
    expect(p).toMatchObject({ examined: ['E1'], links: [], conclusion: null, decision: { forkAfter: SCENARIOS[0].events.length - 1, changes: { regionGuess: false } } });
  });
});

describe('studio draft', () => {
  it('survives a reload even when unfinished', () => {
    const draft = { ...structuredClone(SCENARIOS[0]), title: { en: '', tr: 'Taslak' }, minutes: 0 };
    draft.edges[0].carries = [];
    draft.edges[1].to = draft.edges[1].from;
    expect(validateScenario(draft, SOURCE_IDS).ok).toBe(false);
    expect(parseSaved(JSON.stringify({ draft })).draft).toMatchObject({ title: draft.title, edges: draft.edges, id: draft.id });
  });
  it('is dropped when its shape is broken', () => {
    expect(parseSaved(JSON.stringify({ draft: { nodes: 5 } })).draft).toBeNull();
  });
});

describe('distributed licences', () => {
  it('carry the full current notices of every bundled package', () => {
    const notice = readFileSync('public/THIRD-PARTY-LICENSES.txt', 'utf8');
    const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
    const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
    for (const name of [...Object.keys(dependencies), 'scheduler'])
      expect(flat(notice), name).toContain(flat(readFileSync(`node_modules/${name}/LICENSE`, 'utf8')));
    expect(notice).toContain('SIL OPEN FONT LICENSE');
  });
});

describe('sources and concepts', () => {
  it('sources are unique https links', () => {
    expect(new Set(SOURCE_IDS).size).toBe(SOURCES.length);
    for (const s of SOURCES) expect(isHttpsUrl(s.url) && !!s.title && !!s.publisher, s.id).toBe(true);
  });
  it('every reference points at something real', () => {
    const concepts = new Set(CONCEPTS.map((c) => c.id));
    const cases = new Set(SCENARIOS.map((s) => s.id));
    for (const c of CONCEPTS) {
      expect(c.sources.length, c.id).toBeGreaterThan(0);
      for (const x of c.sources) expect(SOURCE_IDS).toContain(x);
      for (const x of c.related) expect(concepts).toContain(x);
      for (const x of c.cases) expect(cases).toContain(x);
    }
    for (const s of SCENARIOS) for (const n of s.nodes) for (const x of n.sources ?? []) expect(SOURCE_IDS).toContain(x);
  });
});
