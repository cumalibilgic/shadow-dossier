import { useMemo, useState } from 'react';
import { isBuiltIn, useApp } from '../../AppContext';
import { simulate, stateAt } from '../../engine/eventEngine';
import type { Scenario } from '../../engine/types';
import { useStory } from '../../motion';
import { isBegun, isSolved } from '../cases/nextStep';
import { Graph } from '../graph/Graph';

export function Home() {
  const { t, tx, motion, scenarios, progressOf, resetAll } = useApp();
  const state = (s: Scenario) => {
    const p = progressOf(s);
    const solved = isSolved(s, p);
    const begun = isBegun(p);
    return { found: p.examined.length, solved, begun, action: solved ? t('Reopen', 'Yeniden aç') : begun ? t('Continue', 'Devam et') : t('Start', 'Başlat') };
  };
  // Unfinished work first, then the first case nobody has opened.
  const [id, setId] = useState(() => (scenarios.find((s) => state(s).begun && !state(s).solved) ?? scenarios.find((s) => !state(s).begun) ?? scenarios[0]).id);
  const scenario = scenarios.find((s) => s.id === id) ?? scenarios[0];
  const run = useMemo(() => simulate(scenario), [scenario]);
  const events = useMemo(() => run.results.filter((r) => r.occurred), [run]);
  // The preview plays the case as it really happens. Without motion it shows the end of the case.
  const step = useStory(events.length, motion, scenario.id);
  const moment = useMemo(() => stateAt(scenario, run, (step === null ? events.at(-1) : events[step])?.index ?? -1), [scenario, run, events, step]);
  const shown = moment.current && scenario.events[moment.cursor];
  const difficulty = (d: 1 | 2 | 3) => [t('Easy', 'Kolay'), t('Medium', 'Orta'), t('Hard', 'Zor')][d - 1];
  const now = state(scenario);
  const facts = (s: Scenario) => [difficulty(s.difficulty), t(`about ${s.minutes} min`, `yaklaşık ${s.minutes} dk`), t(`${state(s).found} of ${s.evidence.length} evidence found`, `${state(s).found}/${s.evidence.length} kanıt bulundu`), ...(state(s).solved ? [t('solved', 'çözüldü')] : [])].join(', ');
  const href = (s: Scenario) => `#/case/${encodeURIComponent(s.id)}/universe`;

  return (
    <div className="home">
      <div className="home-intro">
        <p className="kicker">{t('Digital Trace Investigation Lab', 'Dijital İz Araştırma Laboratuvarı')}</p>
        <h1>Shadow Dossier</h1>
        <span className="trace" aria-hidden="true" />
        <p className="lead">{t('Every digital decision leaves a trace.', 'Her dijital karar bir iz bırakır.')}</p>
        <p>{t('Investigate a fictional case about digital privacy. Follow the data, connect the evidence, then go back in time, change one decision and see what happens instead.', 'Dijital mahremiyetle ilgili kurgusal bir vakayı araştır. Veriyi izle, kanıtları birbirine bağla; sonra zamanda geri git, tek bir kararı değiştir ve bunun yerine ne olacağını gör.')}</p>
        <ul className="dossiers">
          {scenarios.map((s) => {
            const { action } = state(s);
            return (
              <li key={s.id} className={s.id === scenario.id ? 'on' : ''}>
                <button aria-pressed={s.id === scenario.id} onClick={() => setId(s.id)}>
                  <span className="number">{s.number}</span>
                  <span className="dossier-text">
                    <strong>{tx(s.title)}</strong>
                    <span>{tx(s.topic)}{!isBuiltIn(s.id) && ` (${t('your case', 'senin vakan')})`}</span>
                    <span className="muted">{facts(s)}</span>
                    <Found of={s.evidence.length} found={state(s).found} />
                  </span>
                </button>
                <a className="button" href={href(s)} aria-label={`${action}: ${tx(s.title)}`}>{action}</a>
              </li>
            );
          })}
        </ul>
        {scenarios.some((s) => isBegun(progressOf(s))) && <button className="quiet" onClick={() => confirm(t('Clear your progress in every case? Cases you built in the studio stay.', 'Bütün vakalardaki ilerlemen silinsin mi? Stüdyoda kurduğun vakalar kalır.')) && resetAll()}>{t('Clear all progress', 'Bütün ilerlemeyi sil')}</button>}
      </div>
      <section className="sheet" aria-label={t('Selected case', 'Seçili vaka')}>
        <Graph key={scenario.id} compact scenario={scenario} moment={moment} label={t(`Preview of the data map for ${tx(scenario.title)}`, `${tx(scenario.title)} veri haritasının önizlemesi`)} />
        {shown && <p className="caption"><time>{shown.time}</time> {tx(shown.title)}</p>}
        <div className="sheet-text" key={`text${scenario.id}`}>
          <div>
            <p className="kicker">{t('Case', 'Vaka')} {scenario.number} · {tx(scenario.title)}</p>
            <h2>{tx(scenario.question)}</h2>
            <p>{tx(scenario.description)}</p>
            <p className="muted">{facts(scenario)}</p>
          </div>
          <a className="button primary big" href={href(scenario)}>{now.solved ? t('Reopen the case', 'Vakayı yeniden aç') : now.begun ? t('Continue investigation', 'Araştırmaya devam et') : t('Start investigation', 'Araştırmaya başla')}</a>
        </div>
      </section>
    </div>
  );
}

/** One mark per evidence card. The number stands next to it in words. */
const Found = ({ of, found }: { of: number; found: number }) => (
  <span className="found" aria-hidden="true">{Array.from({ length: of }, (_, i) => <i key={i} className={i < found ? 'on' : ''} />)}</span>
);
