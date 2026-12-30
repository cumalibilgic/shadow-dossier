import { useRef, useState } from 'react';
import { useApp, useMedia } from '../../AppContext';
import type { Effect } from '../../engine/comparisonEngine';
import { compare, courseText, recordText } from '../../engine/comparisonEngine';
import { stateAt, type Run } from '../../engine/eventEngine';
import { settingLabel, valueLabel } from '../../engine/text';
import type { Decision, Scenario } from '../../engine/types';
import { SettingsPanel } from '../cases/SettingsPanel';
import { Graph, type Branch } from '../graph/Graph';
import { Timeline, type Lane } from '../timeline/Timeline';
import { EffectList } from './EffectList';
import { focusOf } from './focus';

interface Props {
  scenario: Scenario; original: Run; alternative: Run | null; decision: Decision; cursor: number; lane: Lane;
  onMove: (cursor: number, lane?: Lane) => void; effects: Effect[]; onDecide: (d: Decision) => void;
}

export function CompareView({ effects, onDecide, ...timeline }: Props) {
  const { scenario, original, alternative, decision, cursor } = timeline;
  const { t, tx, lang, motion } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const phone = useMedia('(max-width: 760px)');
  const maps = useRef<HTMLDivElement>(null);
  const { highlight, marks } = focusOf(scenario, effects.find((e) => e.id === open), step);
  const choose = (id: string | null) => { setOpen(id); setStep(null); };
  const forkEvent = scenario.events[decision.forkAfter];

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
  const group = (...kinds: Effect['kind'][]) => kinds.flatMap((kind) => effects.filter((e) => e.kind === kind));
  const groups: [string, Effect[]][] = [
    [t('For the people involved', 'İnsanlar açısından'), group('outcomeLost', 'outcomeGained', 'outcomeKept')],
    [t('Events that did not happen', 'Oluşmayan olaylar'), group('eventMissing')],
    [t('New events', 'Yeni olaylar'), group('eventNew')],
    [t('Data paths that closed', 'Kapanan veri yolları'), group('pathClosed')],
    [t('New data paths', 'Yeni veri yolları'), group('pathOpened')],
    [t('Same path, different protection or contents', 'Aynı yol, farklı koruma ya da içerik'), group('pathAltered')],
    [t('Lasting records that changed', 'Değişen kalıcı kayıtlar'), group('traceGone', 'traceNew')],
  ];
  const side = (which: Branch['side']): Branch => ({ gone: c.closedPaths, added: c.openedPaths, altered: c.alteredPaths.map((p) => p.edge), side: which });
  const { lane, onMove } = timeline;
  const nothing = !effects.some((e) => e.kind !== 'outcomeKept');

  return (
    <div className="compare">
      <p className="change-line">
        <span className="muted">{forkEvent ? t(`Decided after ${forkEvent.time} ${tx(forkEvent.title)}`, `Karar anı: ${forkEvent.time} ${tx(forkEvent.title)} sonrası`) : t('Decided from the very start', 'Karar en baştan geçerli')}</span>
        {c.changedSettings.map((s) => <span key={s.setting} className="change-chip">{settingLabel(scenario, s.setting, lang)}: {courseText(scenario, s.setting, s.from, lang)} → <b>{valueLabel(scenario, s.setting, s.to, lang)}</b></span>)}
      </p>
      <div className="pair-key">
        {phone && (
          <div className="segmented" role="group" aria-label={t('Timeline shown', 'Gösterilen zaman çizelgesi')}>
            <button aria-pressed={lane === 'original'} onClick={() => onMove(cursor, 'original')}>{t('What happened', 'Olan')}</button>
            <button aria-pressed={lane === 'alternative'} onClick={() => onMove(cursor, 'alternative')}>{t('What would have happened', 'Olabilecek olan')}</button>
          </div>
        )}
        <ul aria-label={t('Marks on the maps', 'Haritalardaki işaretler')}>
          {([['gone', '−', t('path no longer used', 'artık kullanılmayan yol'), c.closedPaths.length], ['added', '+', t('new path', 'yeni yol'), c.openedPaths.length], ['altered', '~', t('same path, different data or protection', 'aynı yol, farklı veri ya da koruma'), c.alteredPaths.length]] as const)
            .map(([kind, sign, text, count]) => <li key={kind} className={count ? kind : 'none'}><b aria-hidden="true">{sign}</b> {text}: {count}</li>)}
        </ul>
      </div>
      <div className="pair" ref={maps}>
        {(!phone || lane === 'original') && <figure><figcaption>{t('What happened', 'Olan')}</figcaption><Graph branch={side('original')} compact scenario={scenario} moment={stateAt(scenario, original, cursor)} highlight={highlight} label={t('Original timeline', 'Özgün zaman çizelgesi')} /></figure>}
        {(!phone || lane === 'alternative') && <figure className="alt"><figcaption>{t('What would have happened', 'Olabilecek olan')}</figcaption><Graph branch={side('alternative')} compact scenario={scenario} moment={stateAt(scenario, alternative, cursor)} highlight={highlight} label={t('Alternative timeline', 'Alternatif zaman çizelgesi')} /></figure>}
      </div>
      <Timeline {...timeline} marks={marks} />
      <div className="compare-lists">
        {nothing ? <EffectList effects={[]} open={null} onOpen={() => {}} /> : groups.filter(([, items]) => items.length).map(([title, items]) => (
          <section key={title}><h2>{title}</h2><GroupList items={items} open={open} onOpen={choose} step={step} onStep={setStep} />
            {items.some((e) => e.id === open && e.kind !== 'outcomeKept') && <button className="to-maps" onClick={() => maps.current?.scrollIntoView({ block: 'start', behavior: motion ? 'smooth' : 'auto' })}>{phone ? t('Show on the map', 'Haritada göster') : t('Show on both maps', 'İki haritada göster')}</button>}</section>
        ))}
        <section>
          <h2>{t('Lasting records in both', 'İkisinde de kalan kayıtlar')}</h2>
          {c.keptTraces.length ? <ul className="plain">{c.keptTraces.map((x, i) => <li key={i}>{recordText(scenario, x, lang)}</li>)}</ul> : <p className="muted">{t('None', 'Yok')}</p>}
        </section>
        <section>
          <h2>{t('Data paths used in both', 'İkisinde de kullanılan veri yolları')}</h2>
          <ul className="plain">{c.keptPaths.map((id) => <li key={id}>{edgeLabel(id)}</li>)}</ul>
        </section>
        <details className="adjust"><summary>{t('Adjust the decision', 'Kararı değiştir')}</summary><SettingsPanel scenario={scenario} original={original} decision={decision} onChange={(d) => { choose(null); onDecide(d); }} /></details>
      </div>
    </div>
  );
}

interface GroupProps { items: Effect[]; open: string | null; onOpen: (id: string | null) => void; step: string | null; onStep: (event: string | null) => void }

function GroupList({ items, open, onOpen, ...steps }: GroupProps) {
  const { t } = useApp();
  // Unchanged functions alone would otherwise read as "nothing changed".
  if (items.every((e) => e.kind === 'outcomeKept'))
    return <ul className="plain">{items.map((e) => <li key={e.id}>{e.text}</li>)}<li className="muted">{t('No function was lost.', 'Hiçbir işlev kaybolmadı.')}</li></ul>;
  return <EffectList effects={items} open={open} onOpen={(e) => onOpen(e?.id ?? null)} {...steps} />;
}
