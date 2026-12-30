import type { Unmet } from './conditions';
import { originalCourse, type CourseStep } from './branchEngine';
import type { ResolvedTrace, Run } from './eventEngine';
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
  goneTraces: ResolvedTrace[];
  newTraces: ResolvedTrace[];
  outcomes: { id: string; before: boolean; after: boolean }[];
}

const happened = (run: Run) => new Set(run.results.filter((r) => r.occurred).map((r) => r.eventId));
const usedEdges = (run: Run) => new Map(run.results.flatMap((r) => (r.edge ? [[r.edge.id, r.edge] as const] : [])));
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
      const a = edgesBefore.get(id)!;
      const b = edgesAfter.get(id)!;
      const inA = new Map(a.carries.map((x) => [x.type, x.readable]));
      const inB = new Map(b.carries.map((x) => [x.type, x.readable]));
      const sealed = [...inA].filter(([t, r]) => r && inB.get(t) === false).map(([t]) => t);
      const exposed = [...inB].filter(([t, r]) => r && inA.get(t) === false).map(([t]) => t);
      const dropped = [...inA.keys()].filter((t) => !inB.has(t));
      const added = [...inB.keys()].filter((t) => !inA.has(t));
      return a.status === b.status && !sealed.length && !exposed.length && !dropped.length && !added.length
        ? []
        : [{ edge: id, from: a.status, to: b.status, sealed, exposed, dropped, added }];
    }),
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

export interface Effect {
  id: string;
  kind: EffectKind;
  text: string;
  why: string[];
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
  const traceText = (t: ResolvedTrace) => `${typeLabel(t.type)} · ${nodeLabel(t.node)}`;
  const readableText = (t: ResolvedTrace) =>
    tr ? (t.readable ? 'okunabilir' : 'okunamaz') : t.readable ? 'readable' : 'unreadable';

  return [
    ...c.missingEvents.map((id): Effect => ({
      id: `missing:${id}`, kind: 'eventMissing', event: id, edge: edgeOf(id),
      text: tr ? `Oluşmadı: ${title(id)}` : `Did not happen: ${title(id)}`,
      why: explainAbsence(scenario, alternative, id, lang),
    })),
    ...c.newEvents.map((id): Effect => ({
      id: `new:${id}`, kind: 'eventNew', event: id, edge: edgeOf(id),
      text: tr ? `Yeni olay: ${title(id)}` : `New event: ${title(id)}`,
      why: newWhy(id),
    })),
    ...c.closedPaths.map((id): Effect => ({
      id: `closed:${id}`, kind: 'pathClosed', edge: id,
      text: tr ? `Veri taşımadı: ${edgeLabel(id)}` : `Carried no data: ${edgeLabel(id)}`,
      why: usersOf(id, original).flatMap((e) => explainAbsence(scenario, alternative, e, lang)),
    })),
    ...c.openedPaths.map((id): Effect => ({
      id: `opened:${id}`, kind: 'pathOpened', edge: id,
      text: tr ? `Yeni veri yolu: ${edgeLabel(id)}` : `New data path: ${edgeLabel(id)}`,
      why: usersOf(id, alternative).flatMap(newWhy),
    })),
    ...c.alteredPaths.map((p): Effect => ({
      id: `altered:${p.edge}`, kind: 'pathAltered', edge: p.edge,
      text: p.from !== p.to || p.sealed.length || p.exposed.length
        ? tr ? `Aynı yol, farklı koruma: ${edgeLabel(p.edge)}` : `Same path, different protection: ${edgeLabel(p.edge)}`
        : tr ? `Aynı yol, farklı içerik: ${edgeLabel(p.edge)}` : `Same path, different contents: ${edgeLabel(p.edge)}`,
      why: [
        ...(p.from !== p.to ? [tr ? `Aktarım durumu ${statusText(p.from, lang)} iken ${statusText(p.to, lang)} oldu.` : `Transfer went from ${statusText(p.from, lang)} to ${statusText(p.to, lang)}.`] : []),
        ...(p.sealed.length ? [tr ? `Alıcı artık şunu okuyamıyor: ${p.sealed.map(typeLabel).join(', ')}.` : `The receiver can no longer read: ${p.sealed.map(typeLabel).join(', ')}.`] : []),
        ...(p.exposed.length ? [tr ? `Alıcı artık şunu okuyabiliyor: ${p.exposed.map(typeLabel).join(', ')}.` : `The receiver can now read: ${p.exposed.map(typeLabel).join(', ')}.`] : []),
        ...(p.dropped.length ? [tr ? `Artık bu yoldan geçmiyor: ${p.dropped.map(typeLabel).join(', ')}.` : `No longer sent this way: ${p.dropped.map(typeLabel).join(', ')}.`] : []),
        ...(p.added.length ? [tr ? `Artık bu yoldan da geçiyor: ${p.added.map(typeLabel).join(', ')}.` : `Now also sent this way: ${p.added.map(typeLabel).join(', ')}.`] : []),
        tr ? `Bu dalda değişen: ${changes}.` : `Changed in this branch: ${changes}.`,
      ],
    })),
    ...c.goneTraces.map((t, i): Effect => ({
      id: `gone:${i}:${traceKey(t)}`, kind: 'traceGone', node: t.node, event: t.event,
      text: tr ? `Kalıcı kayıt oluşmadı: ${traceText(t)} (${readableText(t)})` : `No lasting record: ${traceText(t)} (${readableText(t)})`,
      why: c.missingEvents.includes(t.event)
        ? explainAbsence(scenario, alternative, t.event, lang)
        : [tr ? `Kayıt yine oluştu ama okunabilirliği değişti (${changes}).` : `A record is still made, but who can read it changed (${changes}).`],
    })),
    ...c.newTraces.map((t, i): Effect => ({
      id: `kept:${i}:${traceKey(t)}`, kind: 'traceNew', node: t.node, event: t.event,
      text: tr ? `Yeni kalıcı kayıt: ${traceText(t)} (${readableText(t)})` : `New lasting record: ${traceText(t)} (${readableText(t)})`,
      why: c.newEvents.includes(t.event)
        ? newWhy(t.event)
        : [tr ? `Aynı olay, farklı ayarlarla kayıt bıraktı (${changes}).` : `The same event left its record under different settings (${changes}).`],
    })),
    ...c.outcomes.filter((o) => o.before || o.after).map((o): Effect => {
      const outcome = scenario.outcomes.find((x) => x.id === o.id)!;
      const label = pick(outcome.label, lang);
      const kind = o.before && o.after ? 'outcomeKept' : o.before ? 'outcomeLost' : 'outcomeGained';
      return {
        id: `outcome:${o.id}`, kind,
        text: { outcomeKept: tr ? `Devam ediyor: ${label}` : `Still works: ${label}`,
                outcomeLost: tr ? `Artık çalışmıyor: ${label}` : `No longer works: ${label}`,
                outcomeGained: tr ? `Artık çalışıyor: ${label}` : `Now works: ${label}` }[kind],
        why: kind === 'outcomeKept'
          ? [tr ? 'Modelde bu işlevin dayandığı olay, değiştirdiğin ayar yüzünden engellenmiyor.' : 'In the model, the event this function relies on is not blocked by the setting you changed.']
          : kind === 'outcomeLost'
            ? outcome.anyOf.flatMap((e) => explainAbsence(scenario, alternative, e, lang))
            : outcome.anyOf.filter((e) => c.newEvents.includes(e)).flatMap(newWhy),
      };
    }),
  ].map((e) => ({ ...e, why: [...new Set(e.why)] }));
}

export function statusText(status: EdgeStatus, lang: Lang): string {
  return {
    encrypted: ['encrypted in transit', 'aktarımda şifreli'],
    plain: ['unprotected in transit', 'aktarımda korumasız'],
    unknown: ['protection unknown', 'koruması bilinmiyor'],
    local: ['local access', 'yerel erişim'],
    closed: ['closed', 'kapalı'],
  }[status][lang === 'tr' ? 1 : 0];
}
