import { useApp } from '../../AppContext';
import type { CausalStep, Effect, EffectKind } from '../../engine/comparisonEngine';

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
          {open === e.id && <Why effect={e} />}
        </li>
      ))}
    </ul>
  );
}

/** The path from a decision to this result. Without one, the reasons the model gives. */
function Why({ effect }: { effect: Effect }) {
  const { t } = useApp();
  const role: Record<CausalStep['role'], string> = {
    decision: t('Your decision', 'Kararın'), condition: t('Condition', 'Koşul'), event: t('Event', 'Olay'), result: t('Result', 'Sonuç'),
  };
  return (
    <div className="why">
      <h4>{t('Why?', 'Neden?')}</h4>
      {effect.chain.length ? <ol className="chain">{effect.chain.map((s, i) => <li key={i} className={s.role}><b>{role[s.role]}</b> <span>{s.text}</span></li>)}</ol>
        : effect.why.length ? <ul>{effect.why.map((w) => <li key={w}>{w}</li>)}</ul>
        : <p>{t('The model does not define a cause for this.', 'Model bunun için bir neden tanımlamıyor.')}</p>}
    </div>
  );
}
