import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { emptyProgress, fitProgress, loadSaved, storeSaved, type Saved } from './data/progress';
import { SCENARIOS } from './data/scenarios';
import { pick } from './engine/text';
import type { CaseProgress, Lang, Scenario, Text } from './engine/types';

interface AppState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Interface text, written next to where it is used: English, then Turkish. */
  t: (en: string, tr: string) => string;
  /** Text that comes from case data. */
  tx: (text: Text) => string;
  motion: boolean;
  setMotion: (on: boolean) => void;
  hints: boolean;
  setHints: (on: boolean) => void;
  scenarios: Scenario[];
  progressOf: (scenario: Scenario) => CaseProgress;
  updateProgress: (scenario: Scenario, change: (p: CaseProgress) => CaseProgress) => void;
  resetProgress: (id: string) => void;
  /** Clears progress in every case. Cases built in the studio stay. */
  resetAll: () => void;
  saveCustom: (scenario: Scenario) => void;
  deleteCustom: (id: string) => void;
  draft: Scenario | null;
  storeDraft: (scenario: Scenario) => void;
  storageWorks: boolean;
}

const Context = createContext<AppState | null>(null);

export function useApp(): AppState {
  const value = use(Context);
  if (!value) throw new Error('AppProvider is missing');
  return value;
}

export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export const isBuiltIn = (id: string) => SCENARIOS.some((s) => s.id === id);

export function AppProvider({ children, initial }: { children: ReactNode; initial?: Saved }) {
  const [saved, setSaved] = useState<Saved>(() => initial ?? loadSaved());
  const [storageWorks, setStorageWorks] = useState(true);
  const reduced = useMedia('(prefers-reduced-motion: reduce)');

  useEffect(() => setStorageWorks(storeSaved(saved)), [saved]);
  useEffect(() => void (document.documentElement.lang = saved.lang), [saved.lang]);
  const motion = saved.motion ?? !reduced;
  // Every transition and animation in the stylesheet asks this attribute.
  useLayoutEffect(() => void (document.documentElement.dataset.motion = motion ? 'on' : 'off'), [motion]);

  const updateProgress = useCallback<AppState['updateProgress']>((scenario, change) => {
    setSaved((s) => {
      const current = fitProgress(s.cases[scenario.id] ?? emptyProgress(), scenario);
      return { ...s, cases: { ...s.cases, [scenario.id]: change(current) } };
    });
  }, []);

  const storeDraft = useCallback((draft: Scenario) => setSaved((s) => (s.draft === draft ? s : { ...s, draft })), []);

  const value = useMemo<AppState>(() => {
    const { lang } = saved;
    // Same object until something is saved, so effects that depend on it do not re-run on every render.
    const fitted = new Map<Scenario, CaseProgress>();
    const progressOf = (scenario: Scenario) => {
      if (!fitted.has(scenario)) fitted.set(scenario, fitProgress(saved.cases[scenario.id] ?? emptyProgress(), scenario));
      return fitted.get(scenario)!;
    };
    const withoutCase = (s: Saved, id: string) => Object.fromEntries(Object.entries(s.cases).filter(([k]) => k !== id));
    return {
      lang,
      setLang: (next) => setSaved((s) => ({ ...s, lang: next })),
      t: (en, tr) => (lang === 'tr' ? tr : en),
      tx: (text) => pick(text, lang),
      motion,
      setMotion: (motion) => setSaved((s) => ({ ...s, motion })),
      hints: saved.hints,
      setHints: (hints) => setSaved((s) => ({ ...s, hints })),
      scenarios: [...SCENARIOS, ...saved.custom.filter((c) => !isBuiltIn(c.id))],
      progressOf,
      updateProgress,
      resetProgress: (id) => setSaved((s) => ({ ...s, cases: withoutCase(s, id) })),
      resetAll: () => setSaved((s) => ({ ...s, cases: {} })),
      saveCustom: (scenario) => setSaved((s) => ({ ...s, custom: [...s.custom.filter((c) => c.id !== scenario.id), scenario] })),
      deleteCustom: (id) => setSaved((s) => ({ ...s, custom: s.custom.filter((c) => c.id !== id), cases: withoutCase(s, id) })),
      draft: saved.draft,
      storeDraft,
      storageWorks,
    };
  }, [saved, motion, storageWorks, updateProgress, storeDraft]);

  return <Context value={value}>{children}</Context>;
}
