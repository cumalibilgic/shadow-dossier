import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, useMedia } from '../../AppContext';
import { hasChanges, runBranches, withFork } from '../../engine/branchEngine';
import { compare, describeEffects } from '../../engine/comparisonEngine';
import { stateAt } from '../../engine/eventEngine';
import { isUnlocked } from '../../engine/evidenceEvaluator';
import type { Decision, Scenario } from '../../engine/types';
import { CompareView } from '../comparison/CompareView';
import { EffectList } from '../comparison/EffectList';
import { focusOf } from '../comparison/focus';
import { Board } from '../evidence/Board';
import { DetailPanel } from '../graph/DetailPanel';
import { Graph, type Branch, type Selection } from '../graph/Graph';
import { GraphList, Legend } from '../graph/GraphExtras';
import { ReportView } from '../reports/ReportView';
import { Timeline, type Lane } from '../timeline/Timeline';
import { Guide } from './Guide';
import { isSolved } from './nextStep';
import { SettingsPanel } from './SettingsPanel';

export type CaseTab = 'universe' | 'board' | 'compare' | 'report';
type Side = 'details' | 'settings' | 'effects';

export function CaseView({ scenario, tab }: { scenario: Scenario; tab: CaseTab }) {
  const { t, tx, lang, progressOf, updateProgress } = useApp();
  const progress = progressOf(scenario);
  const { decision } = progress;
  const { original, alternative } = useMemo(() => runBranches(scenario, progress.decision), [scenario, progress.decision]);
  const effects = useMemo(() => (alternative ? describeEffects(scenario, original, alternative, lang) : []), [scenario, original, alternative, lang]);

  const [cursor, setCursor] = useState(() => original.results.findLastIndex((r) => r.occurred));
  const [wantedLane, setLane] = useState<Lane>(alternative ? 'alternative' : 'original');
  const lane: Lane = alternative ? wantedLane : 'original';
  const [selected, setSelected] = useState<Selection | null>(null);
  const [side, setSide] = useState<Side>('details');
  const [effect, setEffect] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [asList, setAsList] = useState(false);
  const sideBody = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const stacked = useMedia('(max-width: 999px)');
  const phone = useMedia('(max-width: 760px)');
  const closeSheet = useRef<HTMLButtonElement>(null);
  // A newly opened node or panel starts at its top, where the evidence is.
  useEffect(() => void sideBody.current?.scrollTo?.(0, 0), [side, selected]);
  // Below the map on a small screen, the details would otherwise open out of sight.
  useEffect(() => {
    if (stacked && !phone && selected) sideBody.current?.parentElement?.scrollIntoView?.({ block: 'start' });
  }, [stacked, phone, selected]);
  // On a phone they open in a sheet over the timeline, while the map stays in view above it.
  const sheet = phone && !!selected && tab === 'universe';
  const onMap = (s: Selection) => stage.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(`${s.kind}:${s.id}`)}"]`);
  const firstTab = useRef(true);
  // Every view of a case starts at its top.
  useEffect(() => {
    if (firstTab.current) firstTab.current = false;
    else scrollTo(0, 0);
  }, [tab]);
  useEffect(() => {
    if (!sheet || !selected) return;
    const box = onMap(selected)?.getBoundingClientRect();
    if (box) scrollBy(0, box.top + box.height / 2 - innerHeight * 0.24);
  }, [sheet, selected]);
  useEffect(() => {
    if (sheet) closeSheet.current?.focus({ preventScroll: true });
  }, [sheet]);
  const leaveSheet = () => {
    const from = selected;
    setSelected(null);
    if (from) requestAnimationFrame(() => onMap(from)?.focus({ preventScroll: true }));
  };

  const run = lane === 'alternative' ? alternative! : original;
  const moment = stateAt(scenario, run, cursor);
  const branch = useMemo((): Branch | undefined => {
    if (!alternative || lane !== 'alternative') return undefined;
    const c = compare(scenario, original, alternative);
    return { gone: c.closedPaths, added: c.openedPaths, altered: c.alteredPaths.map((p) => p.edge), side: lane };
  }, [scenario, original, alternative, lane]);
  // Leaving the ripples also clears what they point at.
  const { highlight, marks } = focusOf(scenario, side === 'effects' ? effects.find((e) => e.id === effect) : undefined, step);
  const solved = isSolved(scenario, progress);
  const waiting = Object.fromEntries(scenario.nodes.map((n) => [n.id, scenario.evidence.filter((e) => e.node === n.id && !progress.examined.includes(e.id) && isUnlocked(scenario, e, progress.examined)).length]));

  const decide = (next: Decision) => {
    updateProgress(scenario, (p) => ({ ...p, decision: next }));
    setEffect(null);
    setStep(null);
    if (hasChanges(next)) setLane('alternative');
  };
  const select = (s: Selection | null) => { setSelected(s); setSide('details'); };
  const move = (next: number, nextLane?: Lane) => { setCursor(next); if (nextLane) setLane(nextLane); };
  const timeline = { scenario, original, alternative, decision, cursor, lane, onMove: move };

  const tabs: [CaseTab, string][] = [
    ['universe', t('Data map', 'Veri haritası')],
    ['board', `${t('Evidence board', 'Kanıt panosu')} ${progress.examined.length}/${scenario.evidence.length}`],
    ['compare', t('Two futures', 'İki gelecek')],
    ['report', t('Report', 'Rapor')],
  ];

  return (
    <div className="case">
      <header className="case-head">
        <div>
          <p className="kicker">{t('Case', 'Vaka')} {scenario.number} · {tx(scenario.title)}{solved && <span className="solved"> {t('Solved', 'Çözüldü')}</span>}</p>
          <h1>{tx(scenario.question)}</h1>
        </div>
        <nav className="tabs" aria-label={t('Case views', 'Vaka görünümleri')}>
          {tabs.map(([key, label]) => <a key={key} href={`#/case/${encodeURIComponent(scenario.id)}/${key}`} aria-current={tab === key ? 'page' : undefined}>{label}</a>)}
        </nav>
      </header>

      <Guide scenario={scenario} tab={tab} onExamine={(id) => select({ kind: 'node', id })} onDecide={() => setSide('settings')} />
      {tab === 'universe' && (
        <div className={`workbench${sheet ? ' has-sheet' : ''}`}>
          <div className="stage" ref={stage}>
            <div className="stage-bar">
              <div className="segmented" role="group" aria-label={t('View', 'Görünüm')}>
                <button aria-pressed={!asList} onClick={() => setAsList(false)}>{t('Map', 'Harita')}</button>
                <button aria-pressed={asList} onClick={() => setAsList(true)}>{t('List', 'Liste')}</button>
              </div>
              {alternative && (
                <div className="segmented" role="group" aria-label={t('Timeline shown', 'Gösterilen zaman çizelgesi')}>
                  <button aria-pressed={lane === 'original'} onClick={() => setLane('original')}>{t('Original', 'Özgün')}</button>
                  <button aria-pressed={lane === 'alternative'} onClick={() => setLane('alternative')}>{t('Alternative', 'Alternatif')}</button>
                </div>
              )}
              <Legend scenario={scenario} />
            </div>
            {asList ? <GraphList scenario={scenario} moment={moment} onSelect={select} />
              : <Graph scenario={scenario} moment={moment} selected={side === 'effects' && highlight ? null : selected} onSelect={select} waiting={waiting} branch={branch}
                  highlight={highlight}
                  label={t('Data map. The List view gives the same information as text.', 'Veri haritası. Liste görünümü aynı bilgiyi metin olarak verir.')} />}
          </div>
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape is a shortcut; the close button does the same */}
          <aside className="side" aria-label={t('Details and decisions', 'Ayrıntılar ve kararlar')} onKeyDown={(e) => { if (sheet && e.key === 'Escape') leaveSheet(); }}>
            {sheet && <button ref={closeSheet} className="sheet-close" onClick={leaveSheet}>{t('Close details', 'Ayrıntıyı kapat')}</button>}
            <div className="side-tabs" role="group">
              <button aria-pressed={side === 'details'} onClick={() => setSide('details')}>{t('Details', 'Ayrıntı')}</button>
              <button aria-pressed={side === 'settings'} onClick={() => setSide('settings')}>{t('Decisions', 'Kararlar')}</button>
              <button aria-pressed={side === 'effects'} onClick={() => setSide('effects')}>{t('Ripples', 'Etkiler')}{alternative && ` ${effects.filter((e) => e.kind !== 'outcomeKept').length}`}</button>
            </div>
            <div className="side-body" ref={sideBody} key={side}>
              {side === 'details' && (selected ? <DetailPanel scenario={scenario} run={run} moment={moment} selected={selected} onSelect={select} onJump={move} onSettings={() => setSide('settings')} />
                : <Briefing scenario={scenario} />)}
              {side === 'settings' && (
                <>
                  <h2>{t('What if it had been set differently?', 'Ayarlar farklı olsaydı ne olurdu?')}</h2>
                  <p>{t('The original timeline stays as it was. Your version runs beside it.', 'Özgün zaman çizelgesi olduğu gibi kalır. Senin sürümün onun yanında işler.')}</p>
                  <SettingsPanel scenario={scenario} original={original} decision={decision} onChange={decide} />
                  {alternative && <button className="primary" onClick={() => setSide('effects')}>{t('See the ripples', 'Etkileri gör')}</button>}
                </>
              )}
              {side === 'effects' && (alternative ? (
                <>
                  <h2>{t('What your decision set off', 'Kararının tetiklediği')}</h2>
                  <p>{t('Pick one to see why. Only dependencies defined in the model count as causes.', 'Nedenini görmek için birini seç. Yalnızca modelde tanımlı bağımlılıklar neden sayılır.')}</p>
                  <EffectList effects={effects} open={effect} onOpen={(e) => { setEffect(e?.id ?? null); setStep(null); setAsList(false); }} step={step} onStep={setStep} />
                </>
              ) : (
                <>
                  <h2>{t('No ripples yet', 'Henüz bir etki yok')}</h2>
                  <p>{t('Change a decision and every consequence appears here, with its reason.', 'Bir kararı değiştir; bütün sonuçları nedenleriyle burada görünür.')}</p>
                  <button className="primary" onClick={() => setSide('settings')}>{t('Change a decision', 'Bir kararı değiştir')}</button>
                </>
              ))}
            </div>
          </aside>
          <Timeline {...timeline} marks={marks} onFork={(after) => { decide(withFork(decision, after)); setSide('settings'); }} />
        </div>
      )}
      {tab === 'board' && <Board scenario={scenario} />}
      {tab === 'compare' && <CompareView {...timeline} effects={effects} onDecide={decide} />}
      {tab === 'report' && <ReportView scenario={scenario} />}
    </div>
  );
}

function Briefing({ scenario }: { scenario: Scenario }) {
  const { t, tx, hints, setHints } = useApp();
  return (
    <div className="briefing">
      <h2>{t('The case', 'Vaka')}</h2>
      <p>{tx(scenario.description)}</p>
      <h3>{t('Around the map', 'Harita üzerinde')}</h3>
      <p>{t('Select a node to see what it received, what it can read and what it keeps. Select a line to see what travels on it. The timeline moves everything to another moment.', 'Bir düğümü seçince ne aldığını, neyi okuyabildiğini ve neyi sakladığını görürsün. Bir çizgiyi seçince üzerinden ne geçtiği açılır. Zaman çizelgesi her şeyi başka bir ana taşır.')}</p>
      {!hints && <button onClick={() => setHints(true)}>{t('Show tips again', 'İpuçlarını yeniden göster')}</button>}
    </div>
  );
}
