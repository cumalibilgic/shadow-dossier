import {
  EVENT_KINDS, GLYPHS, NODE_KINDS, PROTECTIONS,
  type Carry, type Condition, type InlineSource, type Scenario, type SettingValue, type Text,
} from './types';

export interface ValidationError {
  path: string;
  message: { en: string; tr: string };
}
export type ValidationResult = { ok: true; scenario: Scenario } | { ok: false; errors: ValidationError[] };

export const LIMITS = { fileBytes: 512 * 1024, items: 60, text: 2000, depth: 6 };

type Raw = Record<string, unknown>;
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
const RESERVED = new Set(['constructor', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** A value from the file, short enough to appear in a message. */
const shown = (v: unknown): string => {
  const text = typeof v === 'string' ? v : typeof v;
  return `"${text.length > 40 ? `${text.slice(0, 40)}…` : text}"`;
};

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads JSON text and validates it. Nothing in the file is ever executed. */
export function parseScenario(json: string, knownSources: string[] = []): ValidationResult {
  if (json.length > LIMITS.fileBytes)
    return fail('', 'The file is too large for a case (limit 512 KB).', 'Dosya bir vaka için çok büyük (sınır 512 KB).');
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return fail('', 'This is not valid JSON. Check for a missing comma, quote or bracket.', 'Bu geçerli bir JSON değil. Eksik virgül, tırnak veya parantez olabilir.');
  }
  return validateScenario(raw, knownSources);
}

const fail = (path: string, en: string, tr: string): ValidationResult => ({ ok: false, errors: [{ path, message: { en, tr } }] });

/**
 * Checks shape and every cross-reference, and rebuilds the case from known fields only,
 * so anything unexpected in an imported file is dropped.
 *
 * `draft` accepts what an unfinished studio case may lack (blank text, too few items, a
 * connection back to itself) while still guaranteeing a shape the studio can open.
 */
export function validateScenario(raw: unknown, knownSources: string[] = [], draft = false): ValidationResult {
  if (!isObject(raw)) return fail('', 'The file must contain one case object.', 'Dosya tek bir vaka nesnesi içermeli.');
  const errors: ValidationError[] = [];
  const err = (path: string, en: string, tr: string) => void errors.push({ path, message: { en, tr } });
  const unfinished = draft ? () => {} : err;

  const text = (v: unknown, path: string, required = true): Text => {
    const ok = (s: unknown): s is string => typeof s === 'string' && s.length <= LIMITS.text && (!required || draft || s.trim() !== '');
    if (ok(v)) return v;
    if (isObject(v) && ok(v.en) && ok(v.tr)) return { en: v.en, tr: v.tr };
    err(path, `Needs text, up to ${LIMITS.text} characters (one string, or both "en" and "tr").`, `Metin gerekli, en fazla ${LIMITS.text} karakter (tek metin ya da hem "en" hem "tr").`);
    return '';
  };
  const id = (v: unknown, path: string): string => {
    if (typeof v === 'string' && ID.test(v) && !RESERVED.has(v)) return v;
    err(path, 'Needs an id made of letters, digits, "-" or "_" (up to 40).', 'Harf, rakam, "-" veya "_" içeren bir kimlik gerekli (en fazla 40).');
    return '';
  };
  const oneOf = <T extends string>(v: unknown, options: readonly T[], path: string): T => {
    if (options.includes(v as T)) return v as T;
    err(path, `Must be one of: ${options.join(', ')}.`, `Şunlardan biri olmalı: ${options.join(', ')}.`);
    return options[0];
  };
  const number = (v: unknown, min: number, max: number, path: string): number => {
    if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) return v;
    unfinished(path, `Must be a number from ${min} to ${max}.`, `${min} ile ${max} arasında bir sayı olmalı.`);
    return min;
  };
  const list = <T>(v: unknown, path: string, read: (item: Raw, path: string) => T, min = 0): T[] => {
    if (v === undefined && min === 0) return [];
    if (!Array.isArray(v)) {
      err(path, 'Must be a list.', 'Bir liste olmalı.');
      return [];
    }
    if (v.length < min) unfinished(path, `Needs at least ${min} item(s).`, `En az ${min} öğe gerekli.`);
    if (v.length > LIMITS.items) err(path, `Has more than ${LIMITS.items} items.`, `${LIMITS.items} öğeden fazlası var.`);
    return v.slice(0, LIMITS.items).flatMap((item, i) => {
      if (isObject(item)) return [read(item, `${path}[${i}]`)];
      err(`${path}[${i}]`, 'Must be an object.', 'Bir nesne olmalı.');
      return [];
    });
  };
  const ref = (v: unknown, allowed: Set<string>, path: string, what: [string, string]): string => {
    if (typeof v === 'string' && allowed.has(v)) return v;
    err(path, `Refers to ${what[0]} that does not exist: ${shown(v)}.`, `Var olmayan ${what[1]} gösteriyor: ${shown(v)}.`);
    return '';
  };
  const refs = (v: unknown, allowed: Set<string>, path: string, what: [string, string]): string[] => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      err(path, 'Must be a list.', 'Bir liste olmalı.');
      return [];
    }
    if (v.length > LIMITS.items) unfinished(path, `Has more than ${LIMITS.items} items.`, `${LIMITS.items} öğeden fazlası var.`);
    return v.slice(0, LIMITS.items).map((x, i) => ref(x, allowed, `${path}[${i}]`, what));
  };
  const idSet = (items: { id: string }[], path: string): Set<string> => {
    const seen = new Set<string>();
    items.forEach((item, i) => {
      if (item.id && seen.has(item.id)) err(`${path}[${i}].id`, `The id "${item.id}" is used twice.`, `"${item.id}" kimliği iki kez kullanılmış.`);
      seen.add(item.id);
    });
    return seen;
  };
  const NODE: [string, string] = ['a node', 'bir düğümü'];
  const TYPE: [string, string] = ['a data type', 'bir veri türünü'];
  const EVENT: [string, string] = ['an event', 'bir olayı'];
  const EVIDENCE: [string, string] = ['an evidence card', 'bir kanıt kartını'];
  const HYPOTHESIS: [string, string] = ['a hypothesis', 'bir hipotezi'];

  if (raw.schemaVersion !== 1) err('schemaVersion', 'Must be 1.', '1 olmalı.');

  const settings = list(raw.settings, 'settings', (s, p) => {
    const options = s.options === undefined ? undefined : list(s.options, `${p}.options`, (o, q) => ({ value: id(o.value, `${q}.value`), label: text(o.label, `${q}.label`) }), 2);
    const fallback = options ? '' : false;
    let value: SettingValue = fallback;
    if (options ? options.some((o) => o.value === s.default) : typeof s.default === 'boolean') value = s.default as SettingValue;
    else err(`${p}.default`, options ? 'Must be one of the options.' : 'Must be true or false.', options ? 'Seçeneklerden biri olmalı.' : 'true veya false olmalı.');
    return { id: id(s.id, `${p}.id`), label: text(s.label, `${p}.label`), description: text(s.description ?? '', `${p}.description`, false), ...(options && { options }), default: value };
  });
  idSet(settings, 'settings');

  const settingValue = (settingId: unknown, value: unknown, path: string): SettingValue => {
    const setting = settings.find((s) => s.id === settingId);
    if (setting && (setting.options ? setting.options.some((o) => o.value === value) : typeof value === 'boolean')) return value as SettingValue;
    if (setting) err(path, `Not a possible value of the setting "${setting.id}".`, `"${setting.id}" ayarının alabileceği bir değer değil.`);
    else err(path, `Refers to a setting that does not exist: ${shown(settingId)}.`, `Var olmayan bir ayarı gösteriyor: ${shown(settingId)}.`);
    return false;
  };
  const condition = (v: unknown, path: string, depth = 0): Condition | undefined => {
    if (v === undefined) return undefined;
    if (isObject(v) && depth < LIMITS.depth) {
      const keys = Object.keys(v).sort().join();
      if (keys === 'equals,setting') return { setting: typeof v.setting === 'string' ? v.setting : '', equals: settingValue(v.setting, v.equals, path) };
      if (keys === 'not') {
        const inner = condition(v.not, `${path}.not`, depth + 1);
        if (inner) return { not: inner };
      }
      for (const key of ['all', 'any'] as const) {
        const items = v[key];
        if (keys === key && Array.isArray(items) && items.length && items.length <= LIMITS.items) {
          const children = items.flatMap((c, i) => condition(c, `${path}.${key}[${i}]`, depth + 1) ?? []);
          return key === 'all' ? { all: children } : { any: children };
        }
      }
    }
    err(path, 'Not a valid condition. Use {"setting", "equals"}, {"all"}, {"any"} or {"not"}.', 'Geçerli bir koşul değil. {"setting", "equals"}, {"all"}, {"any"} veya {"not"} kullan.');
    return undefined;
  };
  const flag = (v: unknown, path: string) => (typeof v === 'boolean' ? v : condition(v, path));
  /** Leaves absent optional fields out, so export after import gives the same file. */
  const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

  const dataTypes = list(raw.dataTypes, 'dataTypes', (d, p) => ({ id: id(d.id, `${p}.id`), label: text(d.label, `${p}.label`), glyph: oneOf(d.glyph, GLYPHS, `${p}.glyph`) }), 1);
  const typeIds = idSet(dataTypes, 'dataTypes');

  const nodes = list(raw.nodes, 'nodes', (n, p) => clean({
    id: id(n.id, `${p}.id`), kind: oneOf(n.kind, NODE_KINDS, `${p}.kind`), label: text(n.label, `${p}.label`), role: text(n.role ?? '', `${p}.role`, false),
    x: number(n.x, 0, 1000, `${p}.x`), y: number(n.y, 0, 620, `${p}.y`),
    sources: Array.isArray(n.sources) ? n.sources.filter((s): s is string => typeof s === 'string') : undefined,
  }), 2);
  const nodeIds = idSet(nodes, 'nodes');

  const edges = list(raw.edges, 'edges', (e, p) => {
    const from = ref(e.from, nodeIds, `${p}.from`, NODE);
    const to = ref(e.to, nodeIds, `${p}.to`, NODE);
    if (from && from === to) unfinished(p, 'A connection must join two different nodes.', 'Bağlantı iki farklı düğümü birleştirmeli.');
    return clean({
      id: id(e.id, `${p}.id`), from, to, label: text(e.label, `${p}.label`),
      carries: list(e.carries, `${p}.carries`, (c, q): Carry => clean({ type: ref(c.type, typeIds, `${q}.type`, TYPE), when: condition(c.when, `${q}.when`), readable: flag(c.readable, `${q}.readable`) }), 1),
      when: condition(e.when, `${p}.when`),
      protection: oneOf(e.protection, PROTECTIONS, `${p}.protection`),
      protectionRules: e.protectionRules === undefined ? undefined : list(e.protectionRules, `${p}.protectionRules`, (r, q) => ({ when: condition(r.when ?? null, `${q}.when`) ?? { all: [] }, value: oneOf(r.value, PROTECTIONS, `${q}.value`) })),
      note: e.note === undefined ? undefined : text(e.note, `${p}.note`),
      bend: e.bend === undefined ? undefined : number(e.bend, -300, 300, `${p}.bend`),
    });
  }, 1);
  const edgeIds = idSet(edges, 'edges');

  const allEvents = new Set(Array.isArray(raw.events) ? raw.events.flatMap((x) => (isObject(x) && typeof x.id === 'string' ? [x.id] : [])) : []);
  const earlier = new Set<string>();
  /** Dependencies may only point backwards, which also rules out circles. */
  const needs = (v: unknown, path: string): string[] => {
    const later = Array.isArray(v) ? v.findIndex((x) => allEvents.has(x) && !earlier.has(x)) : -1;
    if (later < 0) return refs(v, earlier, path, ['an earlier event', 'daha önceki bir olayı']);
    err(`${path}[${later}]`, `An event can only depend on earlier ones, but ${shown((v as unknown[])[later])} is this event or a later one.`, `Bir olay yalnızca kendinden öncekilere bağlı olabilir; ${shown((v as unknown[])[later])} bu olayın kendisi ya da daha sonraki bir olay.`);
    return [];
  };
  let lastTime = '';
  const events = list(raw.events, 'events', (e, p) => {
    const time = typeof e.time === 'string' && TIME.test(e.time) ? e.time : '';
    if (!time) err(`${p}.time`, 'Needs a time such as 09:05.', '09:05 gibi bir saat gerekli.');
    else if (time < lastTime) err(`${p}.time`, 'Events must be in time order.', 'Olaylar zaman sırasında olmalı.');
    lastTime = time || lastTime;
    const set = isObject(e.set) ? { setting: typeof e.set.setting === 'string' ? e.set.setting : '', value: settingValue(e.set.setting, e.set.value, `${p}.set`) } : undefined;
    const event = clean({
      id: id(e.id, `${p}.id`), time, kind: oneOf(e.kind, EVENT_KINDS, `${p}.kind`), title: text(e.title, `${p}.title`), detail: text(e.detail ?? '', `${p}.detail`, false),
      node: e.node === undefined ? undefined : ref(e.node, nodeIds, `${p}.node`, NODE),
      edge: e.edge === undefined ? undefined : ref(e.edge, edgeIds, `${p}.edge`, ['a connection', 'bir bağlantıyı']),
      when: condition(e.when, `${p}.when`),
      requires: e.requires === undefined ? undefined : needs(e.requires, `${p}.requires`),
      set,
      traces: e.traces === undefined ? undefined : list(e.traces, `${p}.traces`, (t, q) => clean({
        node: ref(t.node, nodeIds, `${q}.node`, NODE), type: ref(t.type, typeIds, `${q}.type`, TYPE),
        persistence: oneOf(t.persistence, ['transient', 'persistent'] as const, `${q}.persistence`), readable: flag(t.readable, `${q}.readable`),
      })),
    });
    earlier.add(event.id);
    return event;
  }, 1);
  const eventIds = idSet(events, 'events');

  // Evidence and hypotheses refer to each other, so ids are collected first.
  const rawIds = (v: unknown) => new Set(Array.isArray(v) ? v.flatMap((x) => (isObject(x) && typeof x.id === 'string' ? [x.id] : [])) : []);
  const evidenceIds = rawIds(raw.evidence);
  const hypothesisIds = rawIds(raw.hypotheses);
  for (const shared of evidenceIds) if (hypothesisIds.has(shared)) err('hypotheses', `"${shared}" is both an evidence and a hypothesis id.`, `"${shared}" hem kanıt hem hipotez kimliği.`);

  const evidence = list(raw.evidence, 'evidence', (e, p) => {
    const both = Array.isArray(e.supports) && Array.isArray(e.contradicts) ? e.supports.find((h) => (e.contradicts as unknown[]).includes(h)) : undefined;
    if (both !== undefined) unfinished(p, `Speaks both for and against ${shown(both)}.`, `${shown(both)} için hem destekleyici hem çelişen olarak yazılmış.`);
    if (e.stage !== undefined && !Number.isInteger(e.stage)) unfinished(`${p}.stage`, 'Must be a whole number.', 'Tam sayı olmalı.');
    return clean({
    id: id(e.id, `${p}.id`), time: typeof e.time === 'string' && TIME.test(e.time) ? e.time : (err(`${p}.time`, 'Needs a time such as 09:05.', '09:05 gibi bir saat gerekli.'), ''),
    source: text(e.source, `${p}.source`), title: text(e.title, `${p}.title`), observation: text(e.observation, `${p}.observation`),
    node: ref(e.node, nodeIds, `${p}.node`, NODE), event: e.event === undefined ? undefined : ref(e.event, eventIds, `${p}.event`, EVENT),
    stage: number(e.stage ?? 1, 1, 9, `${p}.stage`),
    supports: refs(e.supports, hypothesisIds, `${p}.supports`, HYPOTHESIS), contradicts: refs(e.contradicts, hypothesisIds, `${p}.contradicts`, HYPOTHESIS),
    });
  });
  idSet(evidence, 'evidence');

  const sets = (v: unknown, path: string): string[][] => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      err(path, 'Must be a list of evidence lists.', 'Kanıt listelerinden oluşan bir liste olmalı.');
      return [];
    }
    return v.slice(0, LIMITS.items).map((s, i) => refs(s, evidenceIds, `${path}[${i}]`, EVIDENCE));
  };
  const hypotheses = list(raw.hypotheses, 'hypotheses', (h, p) => {
    const explain = isObject(h.explain) ? h.explain : {};
    return {
      id: id(h.id, `${p}.id`), statement: text(h.statement, `${p}.statement`), supportedBy: sets(h.supportedBy, `${p}.supportedBy`), contradictedBy: sets(h.contradictedBy, `${p}.contradictedBy`),
      explain: clean({
        supported: explain.supported === undefined ? undefined : text(explain.supported, `${p}.explain.supported`, false),
        contradicted: explain.contradicted === undefined ? undefined : text(explain.contradicted, `${p}.explain.contradicted`, false),
        insufficient: text(explain.insufficient ?? '', `${p}.explain.insufficient`, false),
      }),
    };
  });
  idSet(hypotheses, 'hypotheses');

  const relations = list(raw.relations, 'relations', (r, p) => {
    const [a, b] = refs(r.between, evidenceIds, `${p}.between`, EVIDENCE);
    if (!a || !b) err(`${p}.between`, 'Must name two evidence cards.', 'İki kanıt kartı göstermeli.');
    return { between: [a ?? '', b ?? ''] as [string, string], why: text(r.why, `${p}.why`) };
  });
  const outcomes = list(raw.outcomes, 'outcomes', (o, p) => ({ id: id(o.id, `${p}.id`), label: text(o.label, `${p}.label`), anyOf: refs(o.anyOf, eventIds, `${p}.anyOf`, EVENT) }));
  idSet(outcomes, 'outcomes');

  const sources = (Array.isArray(raw.sources) ? raw.sources : []).slice(0, LIMITS.items).flatMap((s: unknown, i): (string | InlineSource)[] => {
    const p = `sources[${i}]`;
    if (typeof s === 'string') {
      if (knownSources.includes(s)) return [s];
      err(p, `Unknown source id "${s}".`, `Bilinmeyen kaynak kimliği "${s}".`);
    } else if (isObject(s)) {
      const url = typeof s.url === 'string' && isHttpsUrl(s.url) ? s.url : '';
      if (!url) unfinished(`${p}.url`, 'Needs a full https:// address without a user name in it.', 'İçinde kullanıcı adı olmayan, tam bir https:// adresi gerekli.');
      if (!url && draft) return [];
      const title = typeof s.title === 'string' ? s.title.trim().slice(0, LIMITS.text) : '';
      if (!title) unfinished(`${p}.title`, 'Needs a title as one string.', 'Tek metin olarak bir başlık gerekli.');
      return [{ id: id(s.id, `${p}.id`), title, url }];
    }
    return [];
  });

  idSet(sources.filter((s): s is InlineSource => typeof s !== 'string'), 'sources');
  if (raw.sources !== undefined && !Array.isArray(raw.sources)) err('sources', 'Must be a list.', 'Bir liste olmalı.');

  const scenario: Scenario = {
    schemaVersion: 1,
    id: id(raw.id, 'id'), number: typeof raw.number === 'string' ? raw.number.slice(0, 12) : '—',
    title: text(raw.title, 'title'), description: text(raw.description, 'description'), question: text(raw.question, 'question'), topic: text(raw.topic ?? '', 'topic', false),
    minutes: number(raw.minutes ?? 10, 1, 240, 'minutes'), difficulty: number(raw.difficulty ?? 1, 1, 3, 'difficulty') as 1 | 2 | 3,
    nodes, dataTypes, settings, edges, events, evidence, relations, hypotheses, outcomes, sources,
  };
  if (![1, 2, 3].includes(scenario.difficulty)) err('difficulty', 'Must be 1, 2 or 3.', '1, 2 veya 3 olmalı.');
  return errors.length ? { ok: false, errors } : { ok: true, scenario };
}

export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    // “https://known.org@other.example” looks like one site and opens another.
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
