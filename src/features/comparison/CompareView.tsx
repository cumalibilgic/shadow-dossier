import { useState } from 'react';
import { useApp } from '../../AppContext';
import type { Effect } from '../../engine/comparisonEngine';
import { compare, courseText } from '../../engine/comparisonEngine';
import { stateAt, type Run } from '../../engine/eventEngine';
import { settingLabel, valueLabel } from '../../engine/text';
import type { Decision, Scenario } from '../../engine/types';
import { SettingsPanel } from '../cases/SettingsPanel';
import { Graph } from '../graph/Graph';
import { Timeline, type Lane } from '../timeline/Timeline';
import { EffectList } from './EffectList';

interface Props {
  scenario: Scenario; original: Run; alternative: Run | null; decision: Decision; cursor: number; lane: Lane;
  onMove: (cursor: number, lane?: Lane) => void; effects: Effect[]; onDecide: (d: Decision) => void;
}

export function CompareView({ effects, onDecide, ...timeline }: Props) {
  const { scenario, original, alternative, decision, cursor } = timeline;
  const { t, tx, lang } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const active = effects.find((e) => e.id === open);
  const highlight = active && { edge: active.edge, node: active.node };

  if (!alternative)
    return (
      <div className="page narrow">
        <h2>{t('Make one different decision', 'Tek bir farklı karar ver')}</h2>
        <p>{t('Both versions will then run side by side.', 'Ardından iki sürüm yan yana işler.')}</p>
        <SettingsPanel scenario={scenario} original={original} decision={decision} onChange={onDecide} />
      </div>
    );

  const c = compare(scenario, original, alternative);
  const edgeLabel = (id: string) => {
    const e = scenario.edges.find((x) => x.id === id)!;
    const node = (n: string) => tx(scenario.nodes.find((x) => x.id === n)!.label);
    return `${node(e.from)} → ${node(e.to)}: ${tx(e.label)}`;
  };
  const group = (...kinds: Effect['kind'][]) => effects.filter((e) => kinds.includes(e.kind));
  const groups: [string, Effect[]][] = [
    [t('For the people involved', 'İnsanlar açısından'), group('outcomeLost', 'outcomeGained', 'outcomeKept')],
    [t('Events that did not happen', 'Oluşmayan olaylar'), group('eventMissing')],
    [t('New events', 'Yeni olaylar'), group('eventNew')],
    [t('Data paths that closed', 'Kapanan veri yolları'), group('pathClosed')],
    [t('New or altered data paths', 'Yeni ya da değişen veri yolları'), group('pathOpened', 'pathAltered')],
    [t('What is kept', 'Saklanan veriler'), group('traceGone', 'traceNew')],
  ];
  const nothing = !effects.some((e) => e.kind !== 'outcomeKept');

  return (
    <div className="compare">
      <p className="change-line">
        {c.changedSettings.map((s) => <span key={s.setting}>{settingLabel(scenario, s.setting, lang)}: {courseText(scenario, s.setting, s.from, lang)} → <b>{valueLabel(scenario, s.setting, s.to, lang)}</b></span>)}
      </p>
      <div className="pair">
        <figure><figcaption>{t('What happened', 'Olan')}</figcaption><Graph compact scenario={scenario} moment={stateAt(scenario, original, cursor)} highlight={highlight} label={t('Original timeline', 'Özgün zaman çizelgesi')} /></figure>
        <figure className="alt"><figcaption>{t('What would have happened', 'Olabilecek olan')}</figcaption><Graph compact scenario={scenario} moment={stateAt(scenario, alternative, cursor)} highlight={highlight} label={t('Alternative timeline', 'Alternatif zaman çizelgesi')} /></figure>
      </div>
      <Timeline {...timeline} />
      <div className="compare-lists">
        {nothing ? <EffectList effects={[]} open={null} onOpen={() => {}} /> : groups.filter(([, items]) => items.length).map(([title, items]) => (
          <section key={title}><h2>{title}</h2><GroupList items={items} open={open} onOpen={setOpen} /></section>
        ))}
        <section>
          <h2>{t('Data paths still open', 'Açık kalan veri yolları')}</h2>
          <ul className="plain">{c.keptPaths.map((id) => <li key={id}>{edgeLabel(id)}</li>)}</ul>
        </section>
        <details className="adjust"><summary>{t('Adjust the decision', 'Kararı değiştir')}</summary><SettingsPanel scenario={scenario} original={original} decision={decision} onChange={(d) => { setOpen(null); onDecide(d); }} /></details>
      </div>
    </div>
  );
}

function GroupList({ items, open, onOpen }: { items: Effect[]; open: string | null; onOpen: (id: string | null) => void }) {
  const { t } = useApp();
  // Unchanged functions alone would otherwise read as "nothing changed".
  if (items.every((e) => e.kind === 'outcomeKept'))
    return <ul className="plain">{items.map((e) => <li key={e.id}>{e.text}</li>)}<li className="muted">{t('No function was lost.', 'Hiçbir işlev kaybolmadı.')}</li></ul>;
  return <EffectList effects={items} open={open} onOpen={(e) => onOpen(e?.id ?? null)} />;
}
