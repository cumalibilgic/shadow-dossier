import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../AppContext';
import { hasChanges, runBranches, withFork } from '../../engine/branchEngine';
import { describeEffects } from '../../engine/comparisonEngine';
import { stateAt } from '../../engine/eventEngine';
import { isUnlocked, judge } from '../../engine/evidenceEvaluator';
import type { Decision, Scenario } from '../../engine/types';
import { CompareView } from '../comparison/CompareView';
import { EffectList } from '../comparison/EffectList';
import { Board } from '../evidence/Board';
import { DetailPanel } from '../graph/DetailPanel';
import { Graph, type Selection } from '../graph/Graph';
import { GraphList, Legend } from '../graph/GraphExtras';
import { ReportView } from '../reports/ReportView';
import { Timeline, type Lane } from '../timeline/Timeline';
import { SettingsPanel } from './SettingsPanel';

export type CaseTab = 'universe' | 'board' | 'compare' | 'report';
type Side = 'details' | 'settings' | 'effects';

export function CaseView({ scenario, tab }: { scenario: Scenario; tab: CaseTab }) {
  const { t, tx, lang, progressOf, updateProgress } = useApp();
  const progress = progressOf(scenario);
  const { decision } = progress;
  const { original, alternative } = useMemo(() => runBranches(scenario, decision), [scenario, JSON.stringify(decision)]);
  const effects = useMemo(() => (alternative ? describeEffects(scenario, original, alternative, lang) : []), [scenario, original, alternative, lang]);

  const [cursor, setCursor] = useState(() => original.results.findLastIndex((r) => r.occurred));
  const [wantedLane, setLane] = useState<Lane>(alternative ? 'alternative' : 'original');
  const lane: Lane = alternative ? wantedLane : 'original';
  const [selected, setSelected] = useState<Selection | null>(null);
  const [side, setSide] = useState<Side>('details');
  const [effect, setEffect] = useState<string | null>(null);
  const [asList, setAsList] = useState(false);
  const sideBody = useRef<HTMLDivElement>(null);
  // A newly opened node or panel starts at its top, where the evidence is.
  useEffect(() => void sideBody.current?.scrollTo?.(0, 0), [side, selected]);

  const moment = stateAt(scenario, lane === 'alternative' ? alternative! : original, cursor);
  const active = effects.find((e) => e.id === effect);
  const solved = !!progress.conclusion && !!judge(scenario, progress.links, progress.conclusion)?.accepted;
  const waiting = Object.fromEntries(scenario.nodes.map((n) => [n.id, scenario.evidence.filter((e) => e.node === n.id && !progress.examined.includes(e.id) && isUnlocked(scenario, e, progress.examined)).length]));

  const decide = (next: Decision) => {
    updateProgress(scenario, (p) => ({ ...p, decision: next }));
    setEffect(null);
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

      {tab === 'universe' && (
        <div className="workbench">
          <div className="stage">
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
              : <Graph scenario={scenario} moment={moment} selected={selected} onSelect={select} waiting={waiting}
                  highlight={active && { edge: active.edge, node: active.node ?? (active.edge ? undefined : scenario.events.find((e) => e.id === active.event)?.node) }}
                  label={t('Data map. The List view gives the same information as text.', 'Veri haritası. Liste görünümü aynı bilgiyi metin olarak verir.')} />}
          </div>
          <aside className="side" aria-label={t('Details and decisions', 'Ayrıntılar ve kararlar')}>
            <div className="side-tabs" role="group">
              <button aria-pressed={side === 'details'} onClick={() => setSide('details')}>{t('Details', 'Ayrıntı')}</button>
              <button aria-pressed={side === 'settings'} onClick={() => setSide('settings')}>{t('Decisions', 'Kararlar')}</button>
              <button aria-pressed={side === 'effects'} onClick={() => setSide('effects')}>{t('Ripples', 'Etkiler')}{alternative && ` ${effects.filter((e) => e.kind !== 'outcomeKept').length}`}</button>
            </div>
            <div className="side-body" ref={sideBody}>
              {side === 'details' && (selected ? <DetailPanel scenario={scenario} moment={moment} selected={selected} onSelect={select} onSettings={() => setSide('settings')} />
                : <Briefing scenario={scenario} waiting={waiting} onSelect={select} onSettings={() => setSide('settings')} />)}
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
                  <EffectList effects={effects} open={effect} onOpen={(e) => { setEffect(e?.id ?? null); setAsList(false); }} />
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
          <Timeline {...timeline} onFork={(after) => { decide(withFork(decision, after)); setSide('settings'); }} />
        </div>
      )}
      {tab === 'board' && <Board scenario={scenario} />}
      {tab === 'compare' && <CompareView {...timeline} effects={effects} onDecide={decide} />}
      {tab === 'report' && <ReportView scenario={scenario} />}
    </div>
  );
}

interface BriefingProps { scenario: Scenario; waiting: Record<string, number>; onSelect: (s: Selection) => void; onSettings: () => void }

function Briefing({ scenario, waiting, onSelect, onSettings }: BriefingProps) {
  const { t, tx, progressOf } = useApp();
  const progress = progressOf(scenario);
  const next = scenario.nodes.find((n) => waiting[n.id]);
  return (
    <div className="briefing">
      <h2>{t('The case', 'Vaka')}</h2>
      <p>{tx(scenario.description)}</p>
      <h3>{t('Your next step', 'Sıradaki adımın')}</h3>
      {next ? (
        <>
          <p>{t(`Numbered tags on the map mark evidence. There is some at “${tx(next.label)}”.`, `Haritadaki numaralı etiketler kanıtları gösterir. “${tx(next.label)}” düğümünde kanıt var.`)}</p>
          <button className="primary" onClick={() => onSelect({ kind: 'node', id: next.id })}>{t(`Look at ${tx(next.label)}`, `İncele: ${tx(next.label)}`)}</button>
        </>
      ) : !progress.conclusion ? (
        <>
          <p>{t('You have examined every card. Connect them to the explanations they speak for or against.', 'Bütün kartları inceledin. Şimdi onları destekledikleri ya da çürüttükleri açıklamalara bağla.')}</p>
          <a className="button primary" href={`#/case/${encodeURIComponent(scenario.id)}/board`}>{t('Open the evidence board', 'Kanıt panosunu aç')}</a>
        </>
      ) : (
        <>
          <p>{t('Now go back in time: which single decision would have changed the outcome?', 'Şimdi zamanda geri git: hangi tek karar sonucu değiştirirdi?')}</p>
          <button className="primary" onClick={onSettings}>{t('Change a decision', 'Bir kararı değiştir')}</button>
        </>
      )}
    </div>
  );
}
