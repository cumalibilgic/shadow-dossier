import { useApp } from '../../AppContext';
import { InlineGlyph, InlineStatus } from '../../components/icons';
import { statusText } from '../../engine/comparisonEngine';
import type { Moment } from '../../engine/eventEngine';
import type { CarriedData } from '../../engine/scenarioEngine';
import type { EdgeStatus, Scenario } from '../../engine/types';
import type { Selection } from './Graph';

export function DataList({ scenario, items }: { scenario: Scenario; items: CarriedData[] }) {
  const { t, tx } = useApp();
  if (!items.length) return <p className="muted">{t('Nothing', 'Hiçbir şey')}</p>;
  return (
    <ul className="data-list">
      {items.map((c) => {
        const type = scenario.dataTypes.find((d) => d.id === c.type)!;
        return <li key={c.type}><InlineGlyph glyph={type.glyph} readable={c.readable} /> {tx(type.label)}{!c.readable && <span className="muted"> · {t('cannot be read here', 'burada okunamaz')}</span>}</li>;
      })}
    </ul>
  );
}

/** The same state as the drawing, in words. Also the easiest way to browse on a phone. */
export function GraphList({ scenario, moment, onSelect }: { scenario: Scenario; moment: Moment; onSelect: (s: Selection) => void }) {
  const { t, tx, lang } = useApp();
  const label = (id: string) => tx(scenario.nodes.find((n) => n.id === id)!.label);
  return (
    <ul className="graph-list">
      {scenario.edges.map((e) => {
        const state = moment.edges[e.id];
        return (
          <li key={e.id} className={state.current ? 'current' : ''}>
            <button className="linklike" onClick={() => onSelect({ kind: 'edge', id: e.id })}><strong>{label(e.from)} → {label(e.to)}</strong></button>
            <p><InlineStatus status={state.status} /> {tx(e.label)}: {statusText(state.status, lang)}. {state.current ? t('In use at this moment.', 'Şu anda kullanılıyor.') : state.uses ? t(`Used ${state.uses} time(s) so far.`, `Şimdiye kadar ${state.uses} kez kullanıldı.`) : t('Not used so far.', 'Henüz kullanılmadı.')}</p>
            {state.uses > 0 ? <><p className="small muted">{t('Last transfer carried', 'Son aktarımın taşıdığı')}</p><DataList scenario={scenario} items={state.moved} /></>
              : state.open && <><p className="small muted">{t('Would carry', 'Kullanılırsa taşıyacağı')}</p><DataList scenario={scenario} items={state.carries} /></>}
          </li>
        );
      })}
    </ul>
  );
}

export function Legend({ scenario }: { scenario: Scenario }) {
  const { t, tx, lang } = useApp();
  return (
    <details className="legend">
      <summary>{t('How to read this map', 'Bu harita nasıl okunur?')}</summary>
      <div>
        <ul>{(['encrypted', 'plain', 'unknown', 'local', 'closed'] as EdgeStatus[]).map((s) => <li key={s}><InlineStatus status={s} /> {statusText(s, lang)}</li>)}</ul>
        <ul>{scenario.dataTypes.map((d) => <li key={d.id}><InlineGlyph glyph={d.glyph} /> {tx(d.label)}</li>)}</ul>
        <ul className="wide">
          <li>{t('A filled shape can be read by whoever receives it. A hollow one cannot.', 'İçi dolu şekli alan taraf okuyabilir, içi boş olanı okuyamaz.')}</li>
          <li>{t('Large shapes that leave one node and reach the next are the transfer of this moment. Small, faint ones mark paths used earlier.', 'Bir düğümden çıkıp diğerine varan büyük şekiller bu anın aktarımıdır. Küçük ve soluk olanlar daha önce kullanılan yolları gösterir.')}</li>
          <li>{t('Shapes on a shelf above a node are data it keeps.', 'Bir düğümün üstündeki rafta duran şekiller, sakladığı verilerdir.')}</li>
          <li>{t('In an alternative timeline a small square marks a connection that is gone (−), new (+) or different (~).', 'Alternatif zaman çizelgesinde küçük kare, kalkan (−), yeni (+) ya da değişen (~) bağlantıyı gösterir.')}</li>
          <li>{t('Each ring around a node is one kind of data it could read under the current settings.', 'Düğümün çevresindeki her halka, geçerli ayarlarla okuyabileceği bir veri türüdür.')}</li>
        </ul>
      </div>
    </details>
  );
}
