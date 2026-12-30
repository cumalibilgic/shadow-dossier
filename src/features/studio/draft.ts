import type { Condition, Lang, Scenario, Text } from '../../engine/types';

export function nextId(prefix: string, existing: { id: string }[]): string {
  let n = existing.length + 1;
  while (existing.some((x) => x.id === `${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

export function uniqueCaseId(wanted: string, taken: string[]): string {
  const base = wanted.slice(0, 34);
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** Changes one language and leaves the other as it is. */
export const editText = (old: Text, value: string, lang: Lang): Text => (typeof old === 'string' ? value : { ...old, [lang]: value });

/** Only plain "setting = value" conditions can be edited in the form; others are kept as they are. */
export const isSimple = (c: Condition | undefined): c is { setting: string; equals: string | boolean } => !!c && 'setting' in c;

/** How many validation problems sit in one part of the case, such as "events[2]" or "events". */
export const problemsIn = (errors: { path: string }[], part: string): number =>
  errors.filter(({ path }) => path === part || path.startsWith(`${part}.`) || path.startsWith(`${part}[`)).length;

export function blankCase(id: string, t: (en: string, tr: string) => string): Scenario {
  return {
    schemaVersion: 1, id, number: 'X01', title: t('Untitled case', 'Adsız vaka'),
    description: t('What seems strange, and to whom?', 'Kime, ne tuhaf geliyor?'), question: t('How could this have happened?', 'Bu nasıl olmuş olabilir?'),
    topic: '', minutes: 5, difficulty: 1,
    nodes: [
      { id: 'n1', kind: 'person', label: t('Someone', 'Biri'), role: '', x: 200, y: 310 },
      { id: 'n2', kind: 'app', label: t('An app', 'Bir uygulama'), role: '', x: 700, y: 310 },
    ],
    dataTypes: [{ id: 'd1', label: t('Usage event', 'Kullanım olayı'), glyph: 'circle' }],
    settings: [{ id: 's1', label: t('Sharing', 'Paylaşım'), description: '', default: true }],
    edges: [{ id: 'c1', from: 'n1', to: 'n2', label: t('Uses', 'Kullanır'), carries: [{ type: 'd1' }], when: { setting: 's1', equals: true }, protection: 'local', bend: 30 }],
    events: [{ id: 'e1', time: '10:00', kind: 'user', title: t('The app is opened', 'Uygulama açılır'), detail: '', node: 'n1', edge: 'c1' }],
    evidence: [{ id: 'K1', time: '10:00', source: t('Record', 'Kayıt'), title: t('First clue', 'İlk ipucu'), observation: t('What does this card show?', 'Bu kart ne gösteriyor?'), node: 'n2', stage: 1, supports: ['H1'], contradicts: [] }],
    relations: [], hypotheses: [{ id: 'H1', statement: t('First explanation', 'İlk açıklama'), supportedBy: [['K1']], contradictedBy: [], explain: { insufficient: '' } }],
    outcomes: [], sources: [],
  };
}

/** Sorts events by time and removes references to things that were deleted, so the draft stays playable. */
export function tidy(s: Scenario): Scenario {
  const ids = (list: { id: string }[]) => new Set(list.map((x) => x.id));
  const nodes = ids(s.nodes);
  const types = ids(s.dataTypes);
  const kept = s.evidence.filter((e) => nodes.has(e.node));
  const evidence = ids(kept);
  const hypotheses = ids(s.hypotheses);
  const holds = (c: Condition): boolean => {
    if ('all' in c) return c.all.every(holds);
    if ('any' in c) return c.any.every(holds);
    if ('not' in c) return holds(c.not);
    const setting = s.settings.find((x) => x.id === c.setting);
    return !!setting && (setting.options ? setting.options.some((o) => o.value === c.equals) : typeof c.equals === 'boolean');
  };
  const when = (c: Condition | undefined) => (c && holds(c) ? c : undefined);
  const flag = (f: boolean | Condition | undefined) => (typeof f === 'object' ? when(f) : f);
  const edges = s.edges
    .filter((e) => nodes.has(e.from) && nodes.has(e.to))
    .map((e) => ({ ...e, when: when(e.when), protectionRules: e.protectionRules?.filter((r) => holds(r.when)), carries: e.carries.filter((c) => types.has(c.type)).map((c) => ({ ...c, when: when(c.when), readable: flag(c.readable) })) }));
  const edgeIds = ids(edges);
  const seen = new Set<string>();
  const events = s.events.toSorted((a, b) => a.time.localeCompare(b.time)).map((e) => {
    const event = {
      ...e, when: when(e.when), node: e.node && nodes.has(e.node) ? e.node : undefined, edge: e.edge && edgeIds.has(e.edge) ? e.edge : undefined,
      requires: e.requires?.filter((id) => seen.has(id)), traces: e.traces?.filter((x) => nodes.has(x.node) && types.has(x.type)).map((x) => ({ ...x, readable: flag(x.readable) })),
      set: e.set && holds({ setting: e.set.setting, equals: e.set.value }) ? e.set : undefined,
    };
    seen.add(e.id);
    return event;
  });
  const cards = (sets: string[][]) => sets.map((set) => set.filter((id) => evidence.has(id))).filter((set) => set.length);
  return {
    ...s, edges, events,
    evidence: kept.map((e) => ({ ...e, event: e.event && seen.has(e.event) ? e.event : undefined, supports: e.supports.filter((h) => hypotheses.has(h)), contradicts: e.contradicts.filter((h) => hypotheses.has(h)) })),
    relations: s.relations.filter((r) => r.between.every((id) => evidence.has(id))),
    hypotheses: s.hypotheses.map((h) => ({ ...h, supportedBy: cards(h.supportedBy), contradictedBy: cards(h.contradictedBy) })),
    outcomes: s.outcomes.map((o) => ({ ...o, anyOf: o.anyOf.filter((id) => seen.has(id)) })).filter((o) => o.anyOf.length),
  };
}
