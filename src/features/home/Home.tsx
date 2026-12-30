import { useMemo, useState } from 'react';
import { isBuiltIn, useApp } from '../../AppContext';
import { simulate, stateAt } from '../../engine/eventEngine';
import { judge } from '../../engine/evidenceEvaluator';
import type { Scenario } from '../../engine/types';
import { Graph } from '../graph/Graph';

export function Home() {
  const { t, tx, scenarios, progressOf } = useApp();
  const [id, setId] = useState(scenarios[0].id);
  const scenario = scenarios.find((s) => s.id === id) ?? scenarios[0];
  const moment = useMemo(() => stateAt(scenario, simulate(scenario), Infinity), [scenario]);
  const difficulty = (d: 1 | 2 | 3) => [t('Easy', 'Kolay'), t('Medium', 'Orta'), t('Hard', 'Zor')][d - 1];
  const state = (s: Scenario) => {
    const p = progressOf(s);
    const solved = p.conclusion && judge(s, p.links, p.conclusion)?.accepted;
    const begun = p.examined.length > 0 || p.links.length > 0 || Object.keys(p.decision.changes).length > 0;
    return { found: p.examined.length, solved, action: solved ? t('Reopen', 'Yeniden aç') : begun ? t('Continue', 'Devam et') : t('Start', 'Başlat') };
  };
  const href = (s: Scenario) => `#/case/${encodeURIComponent(s.id)}/universe`;

  return (
    <div className="home">
      <div className="home-intro">
        <h1>Shadow Dossier</h1>
        <p className="lead">{t('Digital Trace Investigation Lab', 'Dijital İz Araştırma Laboratuvarı')}</p>
        <p>{t('Every digital decision leaves a trace. Open a case, follow the data, find out what really happened, then go back and decide differently.', 'Her dijital karar bir iz bırakır. Bir vaka aç, veriyi izle, gerçekte ne olduğunu bul; sonra geri dön ve farklı karar ver.')}</p>
        <ul className="dossiers">
          {scenarios.map((s) => {
            const { found, solved, action } = state(s);
            return (
              <li key={s.id} className={s.id === scenario.id ? 'on' : ''}>
                <button aria-pressed={s.id === scenario.id} onClick={() => setId(s.id)}>
                  <span className="number">{s.number}</span>
                  <span className="dossier-text">
                    <strong>{tx(s.title)}</strong>
                    <span>{tx(s.topic)}{!isBuiltIn(s.id) && ` (${t('your case', 'senin vakan')})`}</span>
                    <span className="muted">{difficulty(s.difficulty)}, {t(`about ${s.minutes} min`, `yaklaşık ${s.minutes} dk`)}, {t(`${found} of ${s.evidence.length} evidence found`, `${found}/${s.evidence.length} kanıt bulundu`)}{solved ? `, ${t('solved', 'çözüldü')}` : ''}</span>
                  </span>
                </button>
                <a className="button" href={href(s)} aria-label={`${action}: ${tx(s.title)}`}>{action}</a>
              </li>
            );
          })}
        </ul>
      </div>
      <section className="sheet" aria-label={t('Selected case', 'Seçili vaka')}>
        <Graph compact scenario={scenario} moment={moment} label={t(`Preview of the data map for ${tx(scenario.title)}`, `${tx(scenario.title)} veri haritasının önizlemesi`)} />
        <div className="sheet-text">
          <div>
            <h2>{tx(scenario.question)}</h2>
            <p>{tx(scenario.description)}</p>
          </div>
          <a className="button primary big" href={href(scenario)}>{state(scenario).action} {scenario.number}</a>
        </div>
      </section>
    </div>
  );
}
