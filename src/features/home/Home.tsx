import { useMemo, useState } from 'react';
import { isBuiltIn, useApp } from '../../AppContext';
import { simulate, stateAt } from '../../engine/eventEngine';
import type { Scenario } from '../../engine/types';
import { isBegun, isSolved } from '../cases/nextStep';
import { Graph } from '../graph/Graph';

export function Home() {
  const { t, tx, scenarios, progressOf, resetAll } = useApp();
  const state = (s: Scenario) => {
    const p = progressOf(s);
    const solved = isSolved(s, p);
    const begun = isBegun(p);
    return { found: p.examined.length, solved, begun, action: solved ? t('Reopen', 'Yeniden aç') : begun ? t('Continue', 'Devam et') : t('Start', 'Başlat') };
  };
  // Unfinished work first, then the first case nobody has opened.
  const [id, setId] = useState(() => (scenarios.find((s) => state(s).begun && !state(s).solved) ?? scenarios.find((s) => !state(s).begun) ?? scenarios[0]).id);
  const scenario = scenarios.find((s) => s.id === id) ?? scenarios[0];
  const moment = useMemo(() => stateAt(scenario, simulate(scenario), Infinity), [scenario]);
  const difficulty = (d: 1 | 2 | 3) => [t('Easy', 'Kolay'), t('Medium', 'Orta'), t('Hard', 'Zor')][d - 1];
  const now = state(scenario);
  const facts = (s: Scenario) => [difficulty(s.difficulty), t(`about ${s.minutes} min`, `yaklaşık ${s.minutes} dk`), t(`${state(s).found} of ${s.evidence.length} evidence found`, `${state(s).found}/${s.evidence.length} kanıt bulundu`), ...(state(s).solved ? [t('solved', 'çözüldü')] : [])].join(', ');
  const href = (s: Scenario) => `#/case/${encodeURIComponent(s.id)}/universe`;

  return (
    <div className="home">
      <div className="home-intro">
        <h1>Shadow Dossier</h1>
        <p className="lead">{t('Digital Trace Investigation Lab', 'Dijital İz Araştırma Laboratuvarı')}</p>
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
        <Graph compact scenario={scenario} moment={moment} label={t(`Preview of the data map for ${tx(scenario.title)}`, `${tx(scenario.title)} veri haritasının önizlemesi`)} />
        <div className="sheet-text">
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
