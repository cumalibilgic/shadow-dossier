import { useEffect, useState, type CSSProperties } from 'react';
import { useApp } from '../../AppContext';
import { changedEvents, explainAbsence } from '../../engine/comparisonEngine';
import type { Run } from '../../engine/eventEngine';
import type { Decision, Scenario } from '../../engine/types';
import { PLAY_STEP, useTabHidden } from '../../motion';

export type Lane = 'original' | 'alternative';

interface Props {
  scenario: Scenario;
  original: Run;
  alternative: Run | null;
  decision: Decision;
  cursor: number;
  lane: Lane;
  onMove: (cursor: number, lane?: Lane) => void;
  onFork?: (after: number) => void;
  /** Events to point at, for the consequence being explored. */
  marks?: string[];
}

export function Timeline({ scenario, original, alternative, decision, cursor, lane, onMove, onFork, marks = [] }: Props) {
  const { t, tx, lang } = useApp();
  const [playing, setPlaying] = useState(false);
  const hidden = useTabHidden();
  const changed = new Set(alternative ? changedEvents(original, alternative) : []);
  // Column 0 is the moment before anything happened.
  const steps = [-1, ...scenario.events.map((_, i) => i).filter((i) => original.results[i].occurred || alternative?.results[i].occurred)];
  const at = Math.max(0, steps.findLastIndex((i) => i <= cursor));
  const go = (n: number) => onMove(steps[Math.max(0, Math.min(steps.length - 1, n))]);
  const atEnd = at === steps.length - 1;

  // Runs after every render on purpose: each step schedules the next one.
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing || hidden) return;
    if (atEnd) return setPlaying(false);
    const timer = setTimeout(() => go(at + 1), PLAY_STEP);
    return () => clearTimeout(timer);
  });

  const index = steps[at];
  const event = index >= 0 ? scenario.events[index] : null;
  const run = lane === 'alternative' && alternative ? alternative : original;
  const occurred = index < 0 || run.results[index].occurred;
  const fork = alternative ? steps.findLastIndex((i) => i <= decision.forkAfter) : -1;

  const cell = (i: number, column: number, which: Lane) => {
    const here = which === 'original' ? original : alternative!;
    const other = which === 'original' ? alternative : original;
    const happened = i < 0 || here.results[i].occurred;
    if (which === 'alternative' && column <= fork) return <span key={i} className={`cell${column === fork ? ' fork' : ' before'}`} />;
    const decided = which === 'original' && column === fork ? ' decided' : '';
    if (!happened && which === 'original') return <span key={i} className={`cell line${decided}`} />;
    const isNew = which === 'alternative' && happened && !other!.results[i].occurred;
    const name = i < 0 ? t('Before anything happened', 'Hiçbir şey olmadan önce') : `${scenario.events[i].time} ${tx(scenario.events[i].title)}`;
    const differs = which === 'alternative' && i >= 0 && changed.has(scenario.events[i].id);
    const marked = i >= 0 && marks.includes(scenario.events[i].id);
    const note = !happened ? t(', did not happen in this branch', ', bu dalda gerçekleşmedi') : isNew ? t(', only in this branch', ', yalnızca bu dalda') : differs ? t(', different data or protection in this branch', ', bu dalda farklı veri ya da koruma') : '';
    return (
      <span key={i} className={`cell line${decided}`}>
        <button className={`dot${happened ? '' : ' absent'}${isNew ? ' fresh' : ''}${differs ? ' differs' : ''}${marked ? ' marked' : ''}`} aria-label={name + note} title={name + note}
          aria-current={column === at && which === lane ? 'step' : undefined} onClick={() => { setPlaying(false); onMove(i, which); }} />
      </span>
    );
  };

  return (
    <section className="timeline" aria-label={t('Timeline', 'Zaman çizelgesi')} style={{ '--n': steps.length, '--at': at } as CSSProperties}>
      <div className="transport">
        <button onClick={() => { setPlaying(false); go(at - 1); }} disabled={at === 0} aria-label={t('One step back', 'Bir adım geri')}><Arrow back /></button>
        <button className="play" onClick={() => { if (atEnd && !playing) go(0); setPlaying(!playing); }}>{playing ? t('Pause', 'Duraklat') : atEnd ? t('Replay', 'Baştan oynat') : t('Play', 'Oynat')}</button>
        <button onClick={() => { setPlaying(false); go(at + 1); }} disabled={atEnd} aria-label={t('One step forward', 'Bir adım ileri')}><Arrow /></button>
      </div>
      <div className={`lanes on-${lane}`}>
        <div className="playhead" aria-hidden="true" />
        <div className="lane-label" aria-hidden="true" />
        <input type="range" min={0} max={steps.length - 1} value={at} onChange={(e) => { setPlaying(false); go(Number(e.target.value)); }}
          aria-label={t('Move through time', 'Zamanda gezin')} aria-valuetext={event ? `${event.time} ${tx(event.title)}` : t('Start', 'Başlangıç')} />
        <div className="lane-label">{t('Original', 'Özgün')}</div>
        <div className="lane original">{steps.map((i, c) => cell(i, c, 'original'))}</div>
        {alternative && <>
          <div className="lane-label alt">{t('Alternative', 'Alternatif')}</div>
          <div className="lane alternative" key={JSON.stringify(decision)}>{steps.map((i, c) => cell(i, c, 'alternative'))}</div>
        </>}
        <div className="lane-label" aria-hidden="true" />
        <div className="times" aria-hidden="true">{steps.map((i, c) => <span key={i} className={c === at ? 'on' : ''}>{i < 0 ? '' : scenario.events[i].time !== scenario.events[steps[c - 1]]?.time ? scenario.events[i].time : ''}</span>)}</div>
      </div>
      <div className="moment" aria-live="polite">
        {event ? (
          <>
            <h2><time>{event.time}</time> {tx(event.title)}</h2>
            {occurred ? <p>{tx(event.detail)}{lane === 'alternative' && changed.has(event.id) && <b className="differs-note"> {t('It happens in both timelines, but moves or records data differently here.', 'İki zaman çizelgesinde de olur, ama burada veriyi farklı taşır ya da kaydeder.')}</b>}</p> : <p className="absent-note">{t('This did not happen here.', 'Bu, burada gerçekleşmedi.')} {explainAbsence(scenario, run, event.id, lang).join(' ')}</p>}
          </>
        ) : <><h2>{t('Before anything happened', 'Hiçbir şey olmadan önce')}</h2><p>{t('Step forward to watch the case unfold.', 'Vakanın nasıl geliştiğini görmek için ilerle.')}</p></>}
        {onFork && !atEnd && (index < 0 || original.results[index].occurred) && <button className="fork-button" onClick={() => onFork(index)}>{t('Decide differently from here', 'Buradan sonra farklı karar ver')}</button>}
      </div>
    </section>
  );
}

const Arrow = ({ back }: { back?: boolean }) => (
  <svg viewBox="-10 -10 20 20" width="18" height="18" aria-hidden="true"><path d={back ? 'M4-7-4 0l8 7' : 'M-4-7 4 0l-8 7'} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
