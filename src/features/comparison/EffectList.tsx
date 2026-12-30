import { useApp } from '../../AppContext';
import type { Effect, EffectKind } from '../../engine/comparisonEngine';

const SIGN: Record<EffectKind, [string, string]> = {
  eventMissing: ['−', 'gone'], pathClosed: ['−', 'gone'], traceGone: ['−', 'gone'], outcomeLost: ['!', 'warn'],
  eventNew: ['+', 'new'], pathOpened: ['+', 'new'], traceNew: ['+', 'new'], outcomeGained: ['+', 'new'],
  pathAltered: ['~', 'altered'], outcomeKept: ['=', 'kept'],
};

interface Props { effects: Effect[]; open: string | null; onOpen: (e: Effect | null) => void }

export function EffectList({ effects, open, onOpen }: Props) {
  const { t } = useApp();
  if (!effects.some((e) => e.kind !== 'outcomeKept'))
    return <p>{t('This decision changes nothing: everything it could affect had already happened, or never depended on it. Try an earlier moment.', 'Bu karar hiçbir şeyi değiştirmedi: etkileyebileceği her şey çoktan olmuştu ya da ona hiç bağlı değildi. Daha erken bir an dene.')}</p>;
  return (
    <ul className="effects">
      {effects.map((e) => (
        <li key={e.id} className={SIGN[e.kind][1]}>
          <button aria-expanded={open === e.id} onClick={() => onOpen(open === e.id ? null : e)}><span className="sign" aria-hidden="true">{SIGN[e.kind][0]}</span>{e.text}</button>
          {open === e.id && <div className="why"><h4>{t('Why?', 'Neden?')}</h4><ol>{e.why.map((w) => <li key={w}>{w}</li>)}</ol></div>}
        </li>
      ))}
    </ul>
  );
}
