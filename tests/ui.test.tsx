import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../src/AppContext';
import { emptyProgress, emptySaved } from '../src/data/progress';
import { SCENARIOS } from '../src/data/scenarios';
import { SOURCE_IDS } from '../src/data/sources';
import { simulate } from '../src/engine/eventEngine';
import { validateScenario } from '../src/engine/scenarioValidator';
import type { Lang } from '../src/engine/types';
import { CaseView, type CaseTab } from '../src/features/cases/CaseView';
import { edgePath } from '../src/features/graph/geometry';
import { Home } from '../src/features/home/Home';
import { ConceptNetwork } from '../src/features/network/ConceptNetwork';
import { blankCase, editText, tidy, uniqueCaseId } from '../src/features/studio/draft';
import { Studio } from '../src/features/studio/Studio';

const render = (node: React.ReactNode, lang: Lang = 'en', cases = {}) =>
  renderToStaticMarkup(<AppProvider initial={{ ...emptySaved(), lang, cases }}>{node}</AppProvider>);

describe('screens render', () => {
  for (const lang of ['en', 'tr'] as const) {
    it(`all screens in ${lang}`, () => {
      expect(render(<Home />, lang)).toContain(lang === 'tr' ? 'Görünmez İz' : 'The Invisible Trace');
      expect(render(<ConceptNetwork selected="idor" />, lang)).toContain('IDOR');
      expect(render(<Studio />, lang)).toContain(lang === 'tr' ? 'Vaka stüdyosu' : 'Case studio');
      for (const s of SCENARIOS) {
        const all = s.evidence.map((e) => e.id);
        const progress = { ...emptyProgress(), examined: all, links: all.map((from) => ({ from, to: 'H2' })), conclusion: 'H2', decision: { forkAfter: 0, changes: { [s.settings.at(-1)!.id]: !s.settings.at(-1)!.default } } };
        for (const tab of ['universe', 'board', 'compare', 'report'] as CaseTab[]) {
          expect(render(<CaseView scenario={s} tab={tab} />, lang).length).toBeGreaterThan(1000);
          expect(render(<CaseView scenario={s} tab={tab} />, lang, { [s.id]: progress })).not.toMatch(/undefined|NaN|\[object/);
        }
      }
    });
  }
  it('the still preview ends on an event that really happened', () => {
    const still = renderToStaticMarkup(<AppProvider initial={{ ...emptySaved(), motion: false }}><Home /></AppProvider>);
    const caption = still.match(/class="caption"><time>([^<]+)/)?.[1];
    const last = simulate(SCENARIOS[0]).results.findLast((r) => r.occurred)!;
    expect(caption).toBe(SCENARIOS[0].events[last.index].time);
  });
  it('default language is English', () => expect(render(<Home />)).toContain('Digital Trace Investigation Lab'));
});

describe('map', () => {
  it('draws each connection from its source towards its target', () => {
    for (const s of SCENARIOS)
      for (const e of s.edges)
        for (const portrait of [false, true]) {
          const [a, b] = [e.from, e.to].map((id) => s.nodes.find((n) => n.id === id)!);
          const p = edgePath(e, a, b, portrait);
          const d = (q: { x: number; y: number }, n: { x: number; y: number }) => Math.hypot(q.x - (portrait ? n.y : n.x), q.y - (portrait ? n.x : n.y));
          expect(d(p.at(0), a)).toBeLessThan(d(p.at(0), b));
          expect(d(p.at(1), b)).toBeLessThan(d(p.at(1), a));
        }
  });
});

describe('studio drafts', () => {
  const valid = (s: unknown) => validateScenario(s, SOURCE_IDS);
  it('starts from a valid case', () => expect(valid(blankCase('x', (en) => en)).ok).toBe(true));
  it('stays valid after any single item is deleted', () => {
    for (const s of SCENARIOS)
      for (const key of ['nodes', 'dataTypes', 'settings', 'edges', 'events', 'evidence', 'hypotheses'] as const)
        for (const item of s[key]) {
          const r = valid(tidy({ ...s, [key]: (s[key] as { id: string }[]).filter((x) => x.id !== item.id) }));
          const errors = r.ok ? [] : r.errors.filter((e) => !e.path.endsWith('.carries'));
          expect(errors, `${s.id} ${key} ${item.id}`).toEqual([]);
        }
  });
  it('edits one language at a time and avoids taken ids', () => {
    expect(editText({ en: 'a', tr: 'b' }, 'c', 'tr')).toEqual({ en: 'a', tr: 'c' });
    expect(uniqueCaseId('a', ['a', 'a-2'])).toBe('a-3');
  });
});
