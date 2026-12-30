import type { Unmet } from './conditions';
import { originalCourse, type CourseStep } from './branchEngine';
import type { ResolvedTrace, Run } from './eventEngine';
import { edgeSettings, type EdgeState } from './scenarioEngine';
import { pick, settingLabel, valueLabel } from './text';
import type { EdgeStatus, Lang, Scenario, SettingValue } from './types';

export interface Comparison {
  /** `from` is the original's value at the fork and everything it does with the setting afterwards. */
  changedSettings: { setting: string; from: CourseStep[]; to: SettingValue }[];
  missingEvents: string[];
  newEvents: string[];
  closedPaths: string[];
  openedPaths: string[];
  keptPaths: string[];
  /**
   * Same path, used differently. `sealed` and `exposed` travel in both timelines but only one
   * lets the receiver read them; `dropped` and `added` travel in only one timeline.
   */
  alteredPaths: { edge: string; from: EdgeStatus; to: EdgeStatus; sealed: string[]; exposed: string[]; dropped: string[]; added: string[] }[];
  /** Lasting records found in both timelines. */
  keptTraces: ResolvedTrace[];
  goneTraces: ResolvedTrace[];
  newTraces: ResolvedTrace[];
  outcomes: { id: string; before: boolean; after: boolean }[];
}

const happened = (run: Run) => new Set(run.results.filter((r) => r.occurred).map((r) => r.eventId));

/** Every path a run used, with everything that travelled on it. A path can be used more than once. */
export function usedEdges(run: Run): Map<string, EdgeState> {
  const used = new Map<string, EdgeState>();
  for (const { edge } of run.results) {
    if (!edge) continue;
    const before = used.get(edge.id);
    const carries = new Map(before?.carries.map((c) => [c.type, c.readable]));
    for (const c of edge.carries) carries.set(c.type, (carries.get(c.type) ?? false) || c.readable);
    used.set(edge.id, { ...edge, carries: [...carries].map(([type, readable]) => ({ type, readable })) });
  }
  return used;
}

function pathDifference(a: EdgeState, b: EdgeState) {
  const inA = new Map(a.carries.map((x) => [x.type, x.readable]));
  const inB = new Map(b.carries.map((x) => [x.type, x.readable]));
  const difference = {
    edge: a.id, from: a.status, to: b.status,
    sealed: [...inA].filter(([t, r]) => r && inB.get(t) === false).map(([t]) => t),
    exposed: [...inB].filter(([t, r]) => r && inA.get(t) === false).map(([t]) => t),
    dropped: [...inA.keys()].filter((t) => !inB.has(t)),
    added: [...inB.keys()].filter((t) => !inA.has(t)),
  };
  const same = a.status === b.status && [difference.sealed, difference.exposed, difference.dropped, difference.added].every((x) => !x.length);
  return same ? null : difference;
}

/** Events found in both timelines that moved or recorded data differently. */
export const changedEvents = (original: Run, alternative: Run): string[] =>
  original.results.flatMap((a, i) => {
    const b = alternative.results[i];
    const trail = (r: typeof a) => JSON.stringify([r.edge?.status, r.edge?.carries, r.traces]);
    return a.occurred && b.occurred && trail(a) !== trail(b) ? [a.eventId] : [];
  });

const kept = (run: Run) => run.results.flatMap((r) => r.traces).filter((t) => t.persistence === 'persistent');
const traceKey = (t: ResolvedTrace) => `${t.node}|${t.type}|${t.readable}`;

export function compare(scenario: Scenario, original: Run, alternative: Run): Comparison {
  const before = happened(original);
  const after = happened(alternative);
  const edgesBefore = usedEdges(original);
  const edgesAfter = usedEdges(alternative);
  const ids = scenario.events.map((e) => e.id);
  const edgeIds = scenario.edges.map((e) => e.id);
  const tracesBefore = kept(original);
  const tracesAfter = kept(alternative);
  const keysBefore = new Set(tracesBefore.map(traceKey));
  const keysAfter = new Set(tracesAfter.map(traceKey));
  const keptPaths = edgeIds.filter((id) => edgesBefore.has(id) && edgesAfter.has(id));

  return {
    changedSettings: Object.entries(alternative.decision?.changes ?? {}).map(([setting, to]) => ({
      setting,
      from: originalCourse(original, setting, alternative.decision!.forkAfter),
      to,
    })),
    missingEvents: ids.filter((id) => before.has(id) && !after.has(id)),
    newEvents: ids.filter((id) => !before.has(id) && after.has(id)),
    closedPaths: edgeIds.filter((id) => edgesBefore.has(id) && !edgesAfter.has(id)),
    openedPaths: edgeIds.filter((id) => !edgesBefore.has(id) && edgesAfter.has(id)),
    keptPaths,
    alteredPaths: keptPaths.flatMap((id) => {
      // The same event is compared with itself, so a second use of the path cannot hide a difference.
      const shared = original.results.flatMap((r, i) => {
        const b = alternative.results[i].edge;
        return r.edge?.id === id && b ? [[r.edge, b] as const] : [];
      });
      const pairs = shared.length ? shared : [[edgesBefore.get(id)!, edgesAfter.get(id)!] as const];
      return pairs.flatMap(([a, b]) => pathDifference(a, b) ?? []).slice(0, 1);
    }),
    keptTraces: tracesAfter.filter((t, i) => keysBefore.has(traceKey(t)) && tracesAfter.findIndex((x) => traceKey(x) === traceKey(t)) === i),
    goneTraces: tracesBefore.filter((t) => !keysAfter.has(traceKey(t))),
    newTraces: tracesAfter.filter((t) => !keysBefore.has(traceKey(t))),
    outcomes: scenario.outcomes.map((o) => ({
      id: o.id,
      before: o.anyOf.some((e) => before.has(e)),
      after: o.anyOf.some((e) => after.has(e)),
    })),
  };
}

const eventTitle = (scenario: Scenario, id: string, lang: Lang) =>
  pick(scenario.events.find((e) => e.id === id)?.title ?? id, lang);

/** For example “approximate, then off (09:01)”. */
export function courseText(scenario: Scenario, setting: string, course: CourseStep[], lang: Lang): string {
  return course
    .map(({ value, event }) => valueLabel(scenario, setting, value, lang) + (event ? ` (${scenario.events.find((e) => e.id === event)!.time})` : ''))
    .join(lang === 'tr' ? ', sonra ' : ', then ');
}

function requirementText(scenario: Scenario, r: Unmet, lang: Lang): string {
  if ('oneOf' in r) return r.oneOf.map((x) => requirementText(scenario, x, lang)).join(lang === 'tr' ? ' veya ' : ' or ');
  if ('allOf' in r) return `(${r.allOf.map((x) => requirementText(scenario, x, lang)).join(lang === 'tr' ? ' ve ' : ' and ')})`;
  const name = settingLabel(scenario, r.setting, lang);
  const value = valueLabel(scenario, r.setting, r.value, lang);
  if (lang === 'tr') return r.negated ? `“${name}” ayarının “${value}” olmamasını` : `“${name}” ayarının “${value}” olmasını`;
  return r.negated ? `“${name}” to be anything but “${value}”` : `“${name}” to be “${value}”`;
}

/** Titles may contain quotation marks of their own. */
const quoted = (text: string) => `“${text.replaceAll('“', '‘').replaceAll('”', '’')}”`;

/**
 * Why an event did not happen in a run, followed back through the dependencies the
 * scenario defines until a setting is reached. Empty when the event did happen.
 */
export function explainAbsence(scenario: Scenario, run: Run, eventId: string, lang: Lang): string[] {
  const result = run.results.find((r) => r.eventId === eventId);
  if (!result?.reason) return [];
  const title = quoted(eventTitle(scenario, eventId, lang));
  const { reason } = result;
  if (reason.type === 'superseded') {
    const name = settingLabel(scenario, reason.setting, lang);
    return [
      lang === 'tr'
        ? `${title} gerçekleşmedi: bu dalda “${name}” için kararını önceden verdin ve o karar geçerli kaldı.`
        : `${title} did not happen: in this branch you had already decided about “${name}”, and that decision stays in force.`,
    ];
  }
  if (reason.type === 'setting') {
    const list = reason.unmet.map((r) => ('oneOf' in r && reason.unmet.length > 1 ? `(${requirementText(scenario, r, lang)})` : requirementText(scenario, r, lang))).join(lang === 'tr' ? ' ve ' : ' and ');
    return [
      lang === 'tr' ? `${title} için model ${list} şart koşuyor.` : `For ${title}, the model requires ${list}.`,
    ];
  }
  return reason.missing.flatMap((id) => [
    lang === 'tr'
      ? `${title}, ${quoted(eventTitle(scenario, id, lang))} olayına bağlı ve o olay gerçekleşmedi.`
      : `${title} depends on ${quoted(eventTitle(scenario, id, lang))}, which did not happen.`,
    ...explainAbsence(scenario, run, id, lang),
  ]);
}

export type EffectKind =
  | 'eventMissing' | 'eventNew' | 'pathClosed' | 'pathOpened' | 'pathAltered'
  | 'traceGone' | 'traceNew' | 'outcomeKept' | 'outcomeLost' | 'outcomeGained';

export interface CausalStep {
  role: 'decision' | 'condition' | 'event' | 'result';
  text: string;
  /** The event this step is about, so a view can point at it. */
  event?: string;
}

export interface Effect {
  id: string;
  kind: EffectKind;
  text: string;
  why: string[];
  /** Decision to result, step by step. Empty when the model does not tie this to a decision. */
  chain: CausalStep[];
  edge?: string;
  event?: string;
  node?: string;
}

/** The butterfly effect: every difference, each with the reason the model gives for it. */
export function describeEffects(scenario: Scenario, original: Run, alternative: Run, lang: Lang): Effect[] {
  const c = compare(scenario, original, alternative);
  const tr = lang === 'tr';
  const title = (id: string) => eventTitle(scenario, id, lang);
  const edgeOf = (id: string) => scenario.events.find((e) => e.id === id)?.edge;
  const nodeLabel = (id: string) => pick(scenario.nodes.find((n) => n.id === id)?.label ?? id, lang);
  const typeLabel = (id: string) => pick(scenario.dataTypes.find((d) => d.id === id)?.label ?? id, lang);
  const edgeLabel = (id: string) => {
    const e = scenario.edges.find((x) => x.id === id)!;
    return `${nodeLabel(e.from)} → ${nodeLabel(e.to)} (${pick(e.label, lang)})`;
  };
  const changes = c.changedSettings
    .map((s) => `“${settingLabel(scenario, s.setting, lang)}”: ${courseText(scenario, s.setting, s.from, lang)} → ${valueLabel(scenario, s.setting, s.to, lang)}`)
    .join(', ');
  const newWhy = (id: string) => [
    ...explainAbsence(scenario, original, id, lang),
    tr ? `Özgün zaman çizelgesinde bu şart sağlanmıyordu; bu dalda sağlanıyor (${changes}).`
       : `The original timeline did not meet this; this branch does (${changes}).`,
  ];
  const usersOf = (edge: string, run: Run) => run.results.filter((r) => r.edge?.id === edge).map((r) => r.eventId);

  const forkEvent = scenario.events[alternative.decision?.forkAfter ?? -1];
  const since = forkEvent ? (tr ? `${forkEvent.time} sonrasında` : `after ${forkEvent.time}`) : tr ? 'en baştan' : 'from the very start';
  /** The first step of a chain: those of the given settings that were decided differently. */
  const decisionSteps = (settings: string[]): CausalStep[] =>
    c.changedSettings
      .filter((s) => settings.includes(s.setting))
      .map((s) => ({
        role: 'decision',
        text: `“${settingLabel(scenario, s.setting, lang)}”: ${courseText(scenario, s.setting, s.from, lang)} → ${valueLabel(scenario, s.setting, s.to, lang)}, ${since}`,
      }));
  /** Follows an event that is absent in one run back to the condition behind it. */
  const eventChain = (run: Run, id: string, result: string, gained = false): CausalStep[] => {
    const path = [id];
    let reason = run.results.find((r) => r.eventId === id)?.reason;
    while (reason?.type === 'dependency') {
      path.unshift(reason.missing[0]);
      reason = run.results.find((r) => r.eventId === path[0])?.reason;
    }
    if (!reason) return [];
    const decision = decisionSteps(reason.type === 'superseded' ? [reason.setting] : reason.unmet.flatMap(settingsOf));
    if (!decision.length) return [];
    return [
      ...decision,
      ...explainAbsence(scenario, run, path[0], lang).map((text): CausalStep => ({ role: 'condition', event: path[0], text: gained ? (tr ? `${text} Bu dalda şart sağlanıyor.` : `${text} This branch meets that.`) : text })),
      ...path.map((e): CausalStep => ({ role: 'event', event: e, text: gained ? (tr ? `Gerçekleşti: ${title(e)}` : `Happened: ${title(e)}`) : tr ? `Oluşmadı: ${title(e)}` : `Did not happen: ${title(e)}` })),
      { role: 'result', text: result, event: id },
    ];
  };
  /** For differences inside an event that happened in both timelines. */
  const edgeChain = (edge: string | undefined, conditions: string[], result: string): CausalStep[] => {
    const found = scenario.edges.find((e) => e.id === edge);
    const decision = found ? decisionSteps(edgeSettings(found)) : [];
    return decision.length ? [...decision, ...conditions.map((text): CausalStep => ({ role: 'condition', text })), { role: 'result', text: result }] : [];
  };
  const traceText = (t: ResolvedTrace) => `${typeLabel(t.type)} · ${nodeLabel(t.node)}`;
  const readableText = (t: ResolvedTrace) =>
    tr ? (t.readable ? 'okunabilir' : 'okunamaz') : t.readable ? 'readable' : 'unreadable';

  const missing = (id: string, kind: EffectKind, key: string, text: string, rest: Partial<Effect>): Effect => ({
    id: key, kind, text, why: explainAbsence(scenario, alternative, id, lang), chain: eventChain(alternative, id, text), ...rest,
  });
  const gained = (id: string, kind: EffectKind, key: string, text: string, rest: Partial<Effect>): Effect => ({
    id: key, kind, text, why: newWhy(id), chain: eventChain(original, id, text, true), ...rest,
  });

  return [
    ...c.missingEvents.map((id) => missing(id, 'eventMissing', `missing:${id}`, tr ? `Oluşmadı: ${title(id)}` : `Did not happen: ${title(id)}`, { event: id, edge: edgeOf(id) })),
    ...c.newEvents.map((id) => gained(id, 'eventNew', `new:${id}`, tr ? `Yeni olay: ${title(id)}` : `New event: ${title(id)}`, { event: id, edge: edgeOf(id) })),
    ...c.closedPaths.map((id) => {
      const users = usersOf(id, original);
      return missing(users[0], 'pathClosed', `closed:${id}`, tr ? `Veri taşımadı: ${edgeLabel(id)}` : `Carried no data: ${edgeLabel(id)}`,
        { event: users[0], edge: id, why: users.flatMap((e) => explainAbsence(scenario, alternative, e, lang)) });
    }),
    ...c.openedPaths.map((id) => {
      const users = usersOf(id, alternative);
      return gained(users[0], 'pathOpened', `opened:${id}`, tr ? `Yeni veri yolu: ${edgeLabel(id)}` : `New data path: ${edgeLabel(id)}`,
        { event: users[0], edge: id, why: users.flatMap(newWhy) });
    }),
    ...c.alteredPaths.map((p): Effect => {
      const text = p.from !== p.to || p.sealed.length || p.exposed.length
        ? tr ? `Aynı yol, farklı koruma: ${edgeLabel(p.edge)}` : `Same path, different protection: ${edgeLabel(p.edge)}`
        : tr ? `Aynı yol, farklı içerik: ${edgeLabel(p.edge)}` : `Same path, different contents: ${edgeLabel(p.edge)}`;
      const details = [
        ...(p.from !== p.to ? [tr ? `Aktarım durumu ${statusText(p.from, lang)} iken ${statusText(p.to, lang)} oldu.` : `Transfer went from ${statusText(p.from, lang)} to ${statusText(p.to, lang)}.`] : []),
        ...(p.sealed.length ? [tr ? `Alıcı artık şunu okuyamıyor: ${p.sealed.map(typeLabel).join(', ')}.` : `The receiver can no longer read: ${p.sealed.map(typeLabel).join(', ')}.`] : []),
        ...(p.exposed.length ? [tr ? `Alıcı artık şunu okuyabiliyor: ${p.exposed.map(typeLabel).join(', ')}.` : `The receiver can now read: ${p.exposed.map(typeLabel).join(', ')}.`] : []),
        ...(p.dropped.length ? [tr ? `Artık bu yoldan geçmiyor: ${p.dropped.map(typeLabel).join(', ')}.` : `No longer sent this way: ${p.dropped.map(typeLabel).join(', ')}.`] : []),
        ...(p.added.length ? [tr ? `Artık bu yoldan da geçiyor: ${p.added.map(typeLabel).join(', ')}.` : `Now also sent this way: ${p.added.map(typeLabel).join(', ')}.`] : []),
      ];
      return {
        id: `altered:${p.edge}`, kind: 'pathAltered', edge: p.edge, text,
        event: alternative.results.find((r, i) => r.edge?.id === p.edge && original.results[i].edge)?.eventId,
        why: [...details, tr ? `Bu dalda değişen: ${changes}.` : `Changed in this branch: ${changes}.`],
        chain: edgeChain(p.edge, details, text),
      };
    }),
    ...c.goneTraces.map((t, i): Effect => {
      const text = tr ? `Kalıcı kayıt oluşmadı: ${traceText(t)} (${readableText(t)})` : `No lasting record: ${traceText(t)} (${readableText(t)})`;
      const id = `gone:${i}:${traceKey(t)}`;
      if (c.missingEvents.includes(t.event)) return missing(t.event, 'traceGone', id, text, { node: t.node, event: t.event });
      const why = tr ? 'Kayıt yine oluştu ama okunabilirliği değişti.' : 'A record is still made, but who can read it changed.';
      return { id, kind: 'traceGone', text, node: t.node, event: t.event, why: [`${why} (${changes})`], chain: edgeChain(edgeOf(t.event), [why], text) };
    }),
    ...c.newTraces.map((t, i): Effect => {
      const text = tr ? `Yeni kalıcı kayıt: ${traceText(t)} (${readableText(t)})` : `New lasting record: ${traceText(t)} (${readableText(t)})`;
      const id = `kept:${i}:${traceKey(t)}`;
      if (c.newEvents.includes(t.event)) return gained(t.event, 'traceNew', id, text, { node: t.node, event: t.event });
      const why = tr ? 'Aynı olay, farklı ayarlarla kayıt bıraktı.' : 'The same event left its record under different settings.';
      return { id, kind: 'traceNew', text, node: t.node, event: t.event, why: [`${why} (${changes})`], chain: edgeChain(edgeOf(t.event), [why], text) };
    }),
    ...c.outcomes.filter((o) => o.before || o.after).map((o): Effect => {
      const outcome = scenario.outcomes.find((x) => x.id === o.id)!;
      const label = pick(outcome.label, lang);
      const key = `outcome:${o.id}`;
      if (o.before && o.after) {
        // Name the event that provides it, which may not be the one that did so originally.
        const provider = outcome.anyOf.find((e) => !c.missingEvents.includes(e) && !c.newEvents.includes(e) && alternative.results.some((r) => r.eventId === e && r.occurred));
        const replacement = outcome.anyOf.find((e) => c.newEvents.includes(e));
        return {
          id: key, kind: 'outcomeKept', text: tr ? `Devam ediyor: ${label}` : `Still works: ${label}`, chain: [],
          why: provider
            ? [tr ? `${quoted(title(provider))} olayı iki zaman çizelgesinde de gerçekleşiyor.` : `${quoted(title(provider))} happens in both timelines.`]
            : replacement ? [tr ? `Bu dalda bunu ${quoted(title(replacement))} olayı sağlıyor.` : `In this branch ${quoted(title(replacement))} provides it instead.`, ...newWhy(replacement)] : [],
        };
      }
      if (o.before) {
        const lost = outcome.anyOf.filter((e) => c.missingEvents.includes(e));
        return missing(lost[0], 'outcomeLost', key, tr ? `Artık çalışmıyor: ${label}` : `No longer works: ${label}`, { event: lost[0], why: lost.flatMap((e) => explainAbsence(scenario, alternative, e, lang)) });
      }
      const providers = outcome.anyOf.filter((e) => c.newEvents.includes(e));
      return gained(providers[0], 'outcomeGained', key, tr ? `Artık çalışıyor: ${label}` : `Now works: ${label}`, { event: providers[0], why: providers.flatMap(newWhy) });
    }),
  ].map((e) => ({ ...e, why: [...new Set(e.why)], chain: e.chain.filter((s, i) => s.text !== e.chain[i + 1]?.text) }));
}

const settingsOf = (r: Unmet): string[] => ('oneOf' in r ? r.oneOf.flatMap(settingsOf) : 'allOf' in r ? r.allOf.flatMap(settingsOf) : [r.setting]);

/** Lasting record as text, for example “Message content · Cloud backup”. */
export const recordText = (scenario: Scenario, t: ResolvedTrace, lang: Lang): string =>
  `${pick(scenario.dataTypes.find((d) => d.id === t.type)?.label ?? t.type, lang)} · ${pick(scenario.nodes.find((n) => n.id === t.node)?.label ?? t.node, lang)}${t.readable ? '' : lang === 'tr' ? ' (okunamaz)' : ' (unreadable)'}`;

export function statusText(status: EdgeStatus, lang: Lang): string {
  return {
    encrypted: ['encrypted in transit', 'aktarımda şifreli'],
    plain: ['unprotected in transit', 'aktarımda korumasız'],
    unknown: ['protection unknown', 'koruması bilinmiyor'],
    local: ['local access', 'yerel erişim'],
    closed: ['closed', 'kapalı'],
  }[status][lang === 'tr' ? 1 : 0];
}
