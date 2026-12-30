import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { isBuiltIn, useApp } from '../../AppContext';
import { download } from '../../components/download';
import { kindLabel } from '../../components/icons';
import { SCENARIOS } from '../../data/scenarios';
import { SOURCE_IDS } from '../../data/sources';
import { statusText } from '../../engine/comparisonEngine';
import { simulate, stateAt } from '../../engine/eventEngine';
import { LIMITS, parseScenario, validateScenario, type ValidationError } from '../../engine/scenarioValidator';
import { valueLabel } from '../../engine/text';
import { EVENT_KINDS, GLYPHS, NODE_KINDS, PROTECTIONS, type Condition, type EventKind, type Glyph, type Scenario, type Setting, type Text } from '../../engine/types';
import { Graph } from '../graph/Graph';
import { blankCase, editText, isSimple, nextId, problemsIn, tidy, uniqueCaseId } from './draft';

type ListKey = 'nodes' | 'dataTypes' | 'settings' | 'edges' | 'events' | 'evidence' | 'hypotheses';

export function Studio() {
  const { t, tx, lang, scenarios, saveCustom, deleteCustom, draft: storedDraft, storeDraft } = useApp();
  const mine = scenarios.filter((s) => !isBuiltIn(s.id));
  const freshId = (wanted: string) => uniqueCaseId(wanted, scenarios.map((s) => s.id));
  const [draft, setDraft] = useState<Scenario>(() => storedDraft ?? mine.at(-1) ?? blankCase(freshId('my-case'), t));
  const [importErrors, setImportErrors] = useState<ValidationError[]>([]);
  const [message, setMessage] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => storeDraft(draft), [draft, storeDraft]);

  const result = useMemo(() => validateScenario(draft, SOURCE_IDS), [draft]);
  const [lastGood, setLastGood] = useState<Scenario | null>(null);
  if (result.ok && lastGood !== result.scenario) setLastGood(result.scenario);
  const preview = result.ok ? result.scenario : lastGood;
  const saved = result.ok && mine.some((s) => JSON.stringify(s) === JSON.stringify(result.scenario));

  const change = (next: Partial<Scenario>) => { setMessage(''); setDraft((d) => ({ ...d, ...next })); };
  const load = (s: Scenario, note: string) => { setDraft(s); setImportErrors([]); setMessage(note); };

  function patch<K extends ListKey>(key: K, id: string, next: Partial<Scenario[K][number]>) {
    change({ [key]: (draft[key] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...next } : x)) } as Partial<Scenario>);
  }
  function add<K extends ListKey>(key: K, item: Scenario[K][number]) {
    change({ [key]: [...draft[key], item] } as Partial<Scenario>);
  }
  const remove = (key: ListKey, id: string) => {
    setMessage('');
    setDraft((d) => tidy({ ...d, [key]: (d[key] as { id: string }[]).filter((x) => x.id !== id) }));
  };

  const untouched = useRef(storedDraft ? null : draft);
  /** Opening another case replaces the draft, so unsaved work needs a yes first. */
  const mayLeave = () => saved || draft === untouched.current || confirm(t('Leave this draft? Unsaved changes will be lost.', 'Bu taslaktan çıkılsın mı? Kaydedilmemiş değişiklikler kaybolur.'));

  const importFile = async (f: File | undefined) => {
    if (!f) return;
    setMessage('');
    const parsed = parseScenario(f.size > LIMITS.fileBytes ? ' '.repeat(LIMITS.fileBytes + 1) : await f.text(), SOURCE_IDS);
    if (!parsed.ok) return setImportErrors(parsed.errors);
    const s = parsed.scenario;
    if (!mayLeave()) return;
    // Never let an import take over a case that already exists under the same id.
    if (scenarios.some((x) => x.id === s.id)) return load({ ...s, id: freshId(s.id) }, t(`A case with this id already exists, so “${tx(s.title)}” was imported as a separate copy. Save it to play it.`, `Bu kimlikte bir vaka zaten var; “${tx(s.title)}” ayrı bir kopya olarak içe aktarıldı. Oynamak için kaydet.`));
    load(s, t(`Imported “${tx(s.title)}”. Save it to play it.`, `“${tx(s.title)}” içe aktarıldı. Oynamak için kaydet.`));
  };
  const save = () => {
    if (!result.ok) return;
    saveCustom(result.scenario);
    setMessage(t('Saved in this browser.', 'Bu tarayıcıya kaydedildi.'));
  };

  const text = (label: string, value: Text | undefined, set: (v: Text) => void, long = false) => (
    <label className="field"><span>{label}</span>
      {long ? <textarea rows={2} maxLength={LIMITS.text} value={tx(value ?? '')} onChange={(e) => set(editText(value ?? '', e.target.value, lang))} />
        : <input value={tx(value ?? '')} maxLength={LIMITS.text} onChange={(e) => set(editText(value ?? '', e.target.value, lang))} />}
    </label>
  );
  const choose = (label: string, value: string, options: [string, string][], set: (v: string) => void) => (
    <label className="field"><span>{label}</span><select value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  const range = (label: string, value: number, max: number, set: (v: number) => void, min = 0) => (
    <label className="field"><span>{label}</span><input type="range" min={min} max={max} step={10} value={value} onChange={(e) => set(Number(e.target.value))} /></label>
  );
  const time = (value: string, set: (v: string) => void) => <label className="field"><span>{t('Time', 'Saat')}</span><input type="time" value={value} onChange={(e) => set(e.target.value)} /></label>;
  const checks = (label: string, options: [string, string][], value: string[], set: (v: string[]) => void) => (
    <fieldset className="checks"><legend>{label}</legend>
      {options.length ? options.map(([v, l]) => <label key={v}><input type="checkbox" checked={value.includes(v)} onChange={(e) => set(e.target.checked ? [...value, v] : value.filter((x) => x !== v))} /> {l}</label>) : <span className="muted">{t('Nothing to choose yet', 'Henüz seçenek yok')}</span>}
    </fieldset>
  );
  const condition = (value: Condition | undefined, set: (c: Condition | undefined) => void) => {
    const options = draft.settings.flatMap((s) => values(s).map((v) => ({ key: `${s.id}|${v}`, c: { setting: s.id, equals: v }, label: `${tx(s.label)} = ${valueLabel(draft, s.id, v, lang)}` })));
    const key = !value ? '' : isSimple(value) ? `${value.setting}|${value.equals}` : 'kept';
    return choose(t('Only when', 'Yalnızca şu durumda'), key, [['', t('Always', 'Her zaman')], ...(key === 'kept' ? [['kept', t('Combined rule from the file (kept)', 'Dosyadan gelen birleşik kural (korunur)')] as [string, string]] : []), ...options.map((o): [string, string] => [o.key, o.label])],
      (k) => k !== 'kept' && set(options.find((o) => o.key === k)?.c));
  };

  const nodeOptions = draft.nodes.map((n): [string, string] => [n.id, tx(n.label)]);
  const typeOptions = draft.dataTypes.map((d): [string, string] => [d.id, tx(d.label)]);
  const evidenceOptions = draft.evidence.map((e): [string, string] => [e.id, `${e.id} ${tx(e.title)}`]);
  const hypothesisOptions = draft.hypotheses.map((h): [string, string] => [h.id, tx(h.statement)]);
  const glyphName: Record<Glyph, string> = { circle: t('Circle', 'Daire'), square: t('Square', 'Kare'), diamond: t('Diamond', 'Baklava'), triangle: t('Triangle', 'Üçgen'), bar: t('Bar', 'Çubuk'), cross: t('Cross', 'Artı') };
  const eventName: Record<EventKind, string> = { user: t('Someone acts', 'Biri bir şey yapar'), setting: t('A setting changes', 'Ayar değişir'), local: t('Inside the device', 'Cihazın içinde'), transfer: t('Data is sent', 'Veri gönderilir'), process: t('Data is processed', 'Veri işlenir'), store: t('Data is stored', 'Veri saklanır') };
  const canAct = draft.nodes.length > 1 && draft.dataTypes.length > 0;

  const problems = result.ok ? [] : result.errors;
  const badge = (part: string) => {
    const n = problemsIn(problems, part);
    return n > 0 && <span className="problem-count">{t(`${n} to fix`, `${n} sorun`)}</span>;
  };
  const partNames: Record<string, string> = {
    title: t('Case name', 'Vaka adı'), question: t('Question to solve', 'Çözülecek soru'), description: t('Short story', 'Kısa hikâye'), topic: t('Topic', 'Konu'), minutes: t('Minutes to solve', 'Çözüm süresi (dk)'), difficulty: t('Difficulty', 'Zorluk'),
    nodes: t('Nodes', 'Düğümler'), dataTypes: t('Data types', 'Veri türleri'), settings: t('Settings', 'Ayarlar'), edges: t('Connections', 'Bağlantılar'), events: t('Events', 'Olaylar'), evidence: t('Evidence', 'Kanıtlar'), hypotheses: t('Explanations', 'Açıklamalar'),
    outcomes: t('Outcomes', 'İşlevler'), relations: t('Card relations', 'Kart ilişkileri'), sources: t('Sources', 'Kaynaklar'),
  };
  /** “events[2].title” as “Events, 3: The app is opened”. */
  const placeOf = (path: string): string => {
    const [, key, index] = /^(\w+)(?:\[(\d+)\])?/.exec(path) ?? [];
    const item = index === undefined ? undefined : (draft[key as ListKey] as { label?: Text; title?: Text; statement?: Text }[] | undefined)?.[Number(index)];
    const name = item && tx(item.label ?? item.title ?? item.statement ?? '');
    return `${partNames[key] ?? key}${index === undefined ? '' : `, ${Number(index) + 1}`}${name ? `: ${name}` : ''}`;
  };

  const section = (title: string, key: ListKey, onAdd: () => void, items: { id: string; name: string; body: ReactNode }[], canAdd = true) => (
    <details className="studio-section">
      <summary>{title} <span className="muted">{items.length}</span> {badge(key)}</summary>
      {items.map((i, n) => (
        <details key={i.id} className="studio-item"><summary>{i.name || i.id} {badge(`${key}[${n}]`)}</summary><div className="fields">{i.body}</div><button className="quiet danger" onClick={() => remove(key, i.id)}>{t('Delete', 'Sil')}: {i.name || i.id}</button></details>
      ))}
      <button onClick={onAdd} disabled={!canAdd}>{t('Add', 'Ekle')}</button>
    </details>
  );

  return (
    <div className="studio">
      <header>
        <h1>{t('Case studio', 'Vaka stüdyosu')}</h1>
        <p>{t('Build a fictional case. Use invented people and companies only. It stays in this browser unless you export it.', 'Kurgusal bir vaka kur. Yalnızca uydurma kişi ve şirketler kullan. Dışa aktarmadığın sürece bu tarayıcıda kalır.')}</p>
        <div className="actions">
          <button className="primary" onClick={save} disabled={!result.ok || saved}>{saved ? t('Saved', 'Kaydedildi') : t('Save', 'Kaydet')}</button>
          {saved && <a className="button" href={`#/case/${draft.id}/universe`}>{t('Play this case', 'Bu vakayı oyna')}</a>}
          <button onClick={() => result.ok && download(`${draft.id}.json`, 'application/json', JSON.stringify(result.scenario, null, 2))} disabled={!result.ok}>{t('Export JSON', 'JSON dışa aktar')}</button>
          <button onClick={() => file.current?.click()}>{t('Import JSON', 'JSON içe aktar')}</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ''; }} />
          <select aria-label={t('Open or start a case', 'Vaka aç ya da başlat')} value="" onChange={(e) => {
            const v = e.target.value;
            if (!mayLeave()) return;
            const own = mine.find((s) => s.id === v);
            const source = SCENARIOS.find((s) => s.id === v);
            if (own) load(own, '');
            else if (source) load({ ...structuredClone(source), id: freshId(`${source.id.slice(0, 28)}-copy`), number: 'X01' }, t('This is a copy. The original case is unchanged.', 'Bu bir kopya. Özgün vaka değişmedi.'));
            else load(blankCase(freshId('my-case'), t), '');
          }}>
            <option value="" disabled>{t('Open or start…', 'Aç ya da başlat…')}</option>
            <option value="blank">{t('New blank case', 'Yeni boş vaka')}</option>
            {mine.map((s) => <option key={s.id} value={s.id}>{tx(s.title)}</option>)}
            {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{t('Copy of', 'Kopyası:')} {tx(s.title)}</option>)}
          </select>
          {mine.some((s) => s.id === draft.id) && <button className="quiet danger" onClick={() => { if (confirm(t(`Delete “${tx(draft.title)}” from this browser?`, `“${tx(draft.title)}” bu tarayıcıdan silinsin mi?`))) { deleteCustom(draft.id); load(blankCase(freshId('my-case'), t), t('Case deleted.', 'Vaka silindi.')); } }}>{t('Delete case', 'Vakayı sil')}</button>}
        </div>
        <p role="status">{message}</p>
        {importErrors.length > 0 && <Errors title={t('This file could not be imported. Your draft is unchanged.', 'Bu dosya içe aktarılamadı. Taslağın değişmedi.')} errors={importErrors} />}
      </header>

      <div className="studio-form">
        <details className="studio-section" open>
          <summary>{t('Story', 'Hikâye')}</summary>
          <div className="fields">
            {text(t('Case name', 'Vaka adı'), draft.title, (title) => change({ title }))}
            {text(t('Question to solve', 'Çözülecek soru'), draft.question, (question) => change({ question }))}
            {text(t('Short story', 'Kısa hikâye'), draft.description, (description) => change({ description }), true)}
            {text(t('Topic', 'Konu'), draft.topic, (topic) => change({ topic }))}
            <label className="field"><span>{t('Minutes to solve', 'Çözüm süresi (dk)')}</span><input type="number" min={1} max={240} value={draft.minutes} onChange={(e) => change({ minutes: Number(e.target.value) })} /></label>
            {choose(t('Difficulty', 'Zorluk'), String(draft.difficulty), [['1', t('Easy', 'Kolay')], ['2', t('Medium', 'Orta')], ['3', t('Hard', 'Zor')]], (v) => change({ difficulty: Number(v) as 1 | 2 | 3 }))}
          </div>
        </details>

        {section(t('Nodes', 'Düğümler'), 'nodes', () => add('nodes', { id: nextId('n', draft.nodes), kind: 'server', label: t('New node', 'Yeni düğüm'), role: '', x: 120 + ((draft.nodes.length * 230) % 780), y: 120 + ((draft.nodes.length * 170) % 400) }),
          draft.nodes.map((n) => ({ id: n.id, name: tx(n.label), body: <>
            {text(t('Name', 'Ad'), n.label, (label) => patch('nodes', n.id, { label }))}
            {choose(t('Kind', 'Tür'), n.kind, NODE_KINDS.map((k) => [k, kindLabel(k, lang)]), (kind) => patch('nodes', n.id, { kind: kind as typeof n.kind }))}
            {text(t('What it does', 'Görevi'), n.role, (role) => patch('nodes', n.id, { role }), true)}
            {range(t('Left to right', 'Soldan sağa'), n.x, 940, (x) => patch('nodes', n.id, { x }), 60)}
            {range(t('Top to bottom', 'Yukarıdan aşağıya'), n.y, 550, (y) => patch('nodes', n.id, { y }), 80)}
          </> })))}

        {section(t('Data types', 'Veri türleri'), 'dataTypes', () => add('dataTypes', { id: nextId('d', draft.dataTypes), label: t('New data type', 'Yeni veri türü'), glyph: GLYPHS[draft.dataTypes.length % GLYPHS.length] }),
          draft.dataTypes.map((d) => ({ id: d.id, name: tx(d.label), body: <>
            {text(t('Name', 'Ad'), d.label, (label) => patch('dataTypes', d.id, { label }))}
            {choose(t('Shape on the map', 'Haritadaki şekli'), d.glyph, GLYPHS.map((g) => [g, glyphName[g]]), (glyph) => patch('dataTypes', d.id, { glyph: glyph as Glyph }))}
          </> })))}

        {section(t('Settings', 'Ayarlar'), 'settings', () => add('settings', { id: nextId('s', draft.settings), label: t('New setting', 'Yeni ayar'), description: '', default: true }),
          draft.settings.map((s) => ({ id: s.id, name: tx(s.label), body: <>
            {text(t('Name', 'Ad'), s.label, (label) => patch('settings', s.id, { label }))}
            {text(t('What it decides', 'Neyi belirler?'), s.description, (description) => patch('settings', s.id, { description }), true)}
            {choose(t('Starts as', 'Başlangıç değeri'), String(s.default), values(s).map((v) => [String(v), valueLabel(draft, s.id, v, lang)]), (v) => patch('settings', s.id, { default: values(s).find((x) => String(x) === v)! }))}
          </> })))}

        {section(t('Connections', 'Bağlantılar'), 'edges', () => add('edges', { id: nextId('c', draft.edges), from: draft.nodes[0].id, to: draft.nodes[1].id, label: t('New connection', 'Yeni bağlantı'), carries: [{ type: draft.dataTypes[0].id }], protection: 'encrypted', bend: 30 }),
          draft.edges.map((e) => ({ id: e.id, name: tx(e.label), body: <>
            {text(t('Name', 'Ad'), e.label, (label) => patch('edges', e.id, { label }))}
            {choose(t('From', 'Nereden'), e.from, nodeOptions, (from) => patch('edges', e.id, { from }))}
            {choose(t('To', 'Nereye'), e.to, nodeOptions, (to) => patch('edges', e.id, { to }))}
            {choose(t('Protection', 'Koruma'), e.protection, PROTECTIONS.map((p) => [p, statusText(p, lang)]), (p) => patch('edges', e.id, { protection: p as typeof e.protection }))}
            {condition(e.when, (when) => patch('edges', e.id, { when }))}
            {checks(t('Carries', 'Taşıdığı veriler'), typeOptions, e.carries.map((c) => c.type), (types) => patch('edges', e.id, { carries: types.map((type) => e.carries.find((c) => c.type === type) ?? { type }) }))}
            {checks(t('Receiver cannot read', 'Alıcının okuyamadığı'), typeOptions.filter(([id]) => e.carries.some((c) => c.type === id && typeof c.readable !== 'object')), e.carries.filter((c) => c.readable === false).map((c) => c.type), (sealed) => patch('edges', e.id, { carries: e.carries.map((c) => (typeof c.readable === 'object' ? c : { ...c, readable: sealed.includes(c.type) ? false : undefined })) }))}
            {range(t('Curve', 'Kavis'), e.bend ?? 0, 150, (bend) => patch('edges', e.id, { bend }), -150)}
          </> })), canAct)}

        {section(t('Events', 'Olaylar'), 'events', () => add('events', { id: nextId('e', draft.events), time: draft.events.at(-1)?.time ?? '10:00', kind: 'transfer', title: t('New event', 'Yeni olay'), detail: '' }),
          draft.events.map((e, i) => ({ id: e.id, name: `${e.time} ${tx(e.title)}`, body: <>
            {time(e.time, (v) => v && change({ events: tidy({ ...draft, events: draft.events.map((x) => (x.id === e.id ? { ...x, time: v } : x)) }).events }))}
            {text(t('What happens', 'Ne olur?'), e.title, (title) => patch('events', e.id, { title }))}
            {text(t('Detail', 'Ayrıntı'), e.detail, (detail) => patch('events', e.id, { detail }), true)}
            {choose(t('Kind', 'Tür'), e.kind, EVENT_KINDS.map((k) => [k, eventName[k]]), (kind) => patch('events', e.id, { kind: kind as EventKind, ...(kind !== 'setting' && { set: undefined }) }))}
            {e.kind === 'setting' && choose(t('Changes', 'Değiştirdiği ayar'), e.set ? `${e.set.setting}|${e.set.value}` : '', [['', '—'], ...draft.settings.flatMap((s) => values(s).map((v): [string, string] => [`${s.id}|${v}`, `${tx(s.label)} → ${valueLabel(draft, s.id, v, lang)}`]))],
              (k) => patch('events', e.id, { set: draft.settings.flatMap((s) => values(s).map((v) => ({ setting: s.id, value: v }))).find((x) => `${x.setting}|${x.value}` === k) }))}
            {choose(t('Where', 'Nerede'), e.node ?? '', [['', '—'], ...nodeOptions], (node) => patch('events', e.id, { node: node || undefined }))}
            {choose(t('Uses connection', 'Kullandığı bağlantı'), e.edge ?? '', [['', '—'], ...draft.edges.map((x): [string, string] => [x.id, tx(x.label)])], (edge) => patch('events', e.id, { edge: edge || undefined }))}
            {condition(e.when, (when) => patch('events', e.id, { when }))}
            {checks(t('Needs these to have happened', 'Önce bunların olması gerekir'), draft.events.slice(0, i).map((x) => [x.id, tx(x.title)]), e.requires ?? [], (requires) => patch('events', e.id, { requires }))}
          </> })))}

        {section(t('Evidence', 'Kanıtlar'), 'evidence', () => add('evidence', { id: nextId('K', draft.evidence), time: draft.events[0]?.time ?? '10:00', source: t('Record', 'Kayıt'), title: t('New clue', 'Yeni ipucu'), observation: t('What does this card show?', 'Bu kart ne gösteriyor?'), node: draft.nodes[0].id, stage: 1, supports: [], contradicts: [] }),
          draft.evidence.map((e) => ({ id: e.id, name: `${e.id} ${tx(e.title)}`, body: <>
            {text(t('Title', 'Başlık'), e.title, (title) => patch('evidence', e.id, { title }))}
            {text(t('Kind of source', 'Kaynak türü'), e.source, (source) => patch('evidence', e.id, { source }))}
            {text(t('Observation', 'Gözlem'), e.observation, (observation) => patch('evidence', e.id, { observation }), true)}
            {time(e.time, (v) => v && patch('evidence', e.id, { time: v }))}
            {choose(t('Found at', 'Bulunduğu yer'), e.node, nodeOptions, (node) => patch('evidence', e.id, { node }))}
            {choose(t('Opens in round', 'Açıldığı aşama'), String(e.stage), ['1', '2', '3'].map((x) => [x, x]), (v) => patch('evidence', e.id, { stage: Number(v) }))}
            {checks(t('Speaks for', 'Destekledikleri'), hypothesisOptions, e.supports, (supports) => patch('evidence', e.id, { supports, contradicts: e.contradicts.filter((h) => !supports.includes(h)) }))}
            {checks(t('Speaks against', 'Çeliştikleri'), hypothesisOptions, e.contradicts, (contradicts) => patch('evidence', e.id, { contradicts, supports: e.supports.filter((h) => !contradicts.includes(h)) }))}
          </> })), draft.nodes.length > 0)}

        {section(t('Explanations', 'Açıklamalar'), 'hypotheses', () => add('hypotheses', { id: nextId('H', draft.hypotheses), statement: t('New explanation', 'Yeni açıklama'), supportedBy: [], contradictedBy: [], explain: { insufficient: '' } }),
          draft.hypotheses.map((h) => ({ id: h.id, name: tx(h.statement), body: <>
            {text(t('Explanation', 'Açıklama'), h.statement, (statement) => patch('hypotheses', h.id, { statement }))}
            {checks(t('Proven when all of these are connected', 'Hepsi bağlanınca kanıtlanır'), evidenceOptions, h.supportedBy[0] ?? [], (set) => patch('hypotheses', h.id, { supportedBy: [set, ...h.supportedBy.slice(1)].filter((x) => x.length) }))}
            {checks(t('Refuted when all of these are connected', 'Hepsi bağlanınca çürütülür'), evidenceOptions, h.contradictedBy[0] ?? [], (set) => patch('hypotheses', h.id, { contradictedBy: [set, ...h.contradictedBy.slice(1)].filter((x) => x.length) }))}
            {text(t('Shown when proven', 'Kanıtlanınca gösterilir'), h.explain.supported, (supported) => patch('hypotheses', h.id, { explain: { ...h.explain, supported } }), true)}
            {text(t('Shown when refuted', 'Çürütülünce gösterilir'), h.explain.contradicted, (contradicted) => patch('hypotheses', h.id, { explain: { ...h.explain, contradicted } }), true)}
            {text(t('Hint while undecided', 'Kararsızken gösterilen ipucu'), h.explain.insufficient, (insufficient) => patch('hypotheses', h.id, { explain: { ...h.explain, insufficient } }), true)}
          </> })))}
      </div>

      <aside className="studio-preview" aria-label={t('Live preview', 'Canlı önizleme')}>
        <h2>{t('Live preview', 'Canlı önizleme')}</h2>
        {preview && <Graph compact scenario={preview} moment={stateAt(preview, simulate(preview), Infinity)} label={t('Preview of your data map', 'Veri haritanın önizlemesi')} />}
        {result.ok ? <p>{t('Every reference checks out. The case can be saved and played.', 'Bütün başvurular tutarlı. Vaka kaydedilip oynanabilir.')}</p>
          : <Errors title={t('Fix these before saving. The preview shows the last working version.', 'Kaydetmeden önce bunları düzelt. Önizleme son çalışan hâli gösteriyor.')} errors={result.errors} place={placeOf} />}
        <details className="studio-help">
          <summary>{t('What the form cannot edit', 'Formun düzenleyemedikleri')}</summary>
          <p>{t('Combined conditions, settings with several choices, stored traces, outcomes, card relations and sources live in the JSON file. Export the case, edit them there and import it again. The form keeps them as they are.', 'Birleşik koşullar, çok seçenekli ayarlar, saklanan izler, işlevler, kart ilişkileri ve kaynaklar JSON dosyasında durur. Vakayı dışa aktar, orada düzenle ve yeniden içe aktar. Form bunları olduğu gibi korur.')}</p>
          <p>{t(`Limits: ${LIMITS.fileBytes / 1024} KB per file, ${LIMITS.items} items per list, ${LIMITS.text} characters per text, conditions ${LIMITS.depth} levels deep.`, `Sınırlar: dosya başına ${LIMITS.fileBytes / 1024} KB, liste başına ${LIMITS.items} öğe, metin başına ${LIMITS.text} karakter, koşullarda ${LIMITS.depth} düzey.`)}</p>
          <p>{t('For a worked example, open a copy of a built-in case from “Open or start”.', 'Hazır bir örnek için “Aç ya da başlat” menüsünden bir vakanın kopyasını aç.')}</p>
        </details>
      </aside>
    </div>
  );
}

const values = (s: Setting) => s.options?.map((o) => o.value) ?? [true, false];

/** Imported files are described by field path, the open draft by name. */
function Errors({ title, errors, place }: { title: string; errors: ValidationError[]; place?: (path: string) => string }) {
  const { t, lang } = useApp();
  return (
    <div className="errors" role="alert">
      <p><b>{title}</b></p>
      <ul>{errors.slice(0, 8).map((e, i) => <li key={i}>{e.path && (place ? <b>{place(e.path)}.</b> : <code>{e.path}</code>)} {e.message[lang]}</li>)}</ul>
      {errors.length > 8 && <p>{t(`And ${errors.length - 8} more.`, `Ve ${errors.length - 8} sorun daha.`)}</p>}
    </div>
  );
}
