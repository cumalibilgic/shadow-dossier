import { useApp } from '../../AppContext';
import type { Scenario } from '../../engine/types';
import type { CaseTab } from './CaseView';
import { nextStep } from './nextStep';

interface Props {
  scenario: Scenario;
  tab: CaseTab;
  onExamine: (node: string) => void;
  onDecide: () => void;
}

/** One line of help that follows the investigation. It can be hidden for good. */
export function Guide({ scenario, tab, onExamine, onDecide }: Props) {
  const { t, tx, progressOf, hints, setHints } = useApp();
  if (!hints) return null;
  const next = nextStep(scenario, progressOf(scenario));
  const to = (view: CaseTab) => `#/case/${encodeURIComponent(scenario.id)}/${view}`;
  const link = (view: CaseTab, label: string) => tab !== view && <a className="button" href={to(view)}>{label}</a>;
  const [text, action] = {
    examine: () => [
      t(`Numbered tags on the map mark evidence. There is some at “${tx(next.step === 'examine' ? next.node.label : '')}”.`, `Haritadaki numaralı etiketler kanıtları gösterir. “${tx(next.step === 'examine' ? next.node.label : '')}” düğümünde kanıt var.`),
      next.step === 'examine' && <a className="button" href={to('universe')} onClick={() => onExamine(next.node.id)}>{t(`Look at ${tx(next.node.label)}`, `İncele: ${tx(next.node.label)}`)}</a>,
    ] as const,
    connect: () => [
      t('Compare what the cards say. Then connect each one to the explanations it speaks for or against.', 'Kartların söylediklerini karşılaştır. Sonra her birini desteklediği ya da çürüttüğü açıklamalara bağla.'),
      link('board', t('Open the evidence board', 'Kanıt panosunu aç')),
    ] as const,
    conclude: () => [
      t('When one explanation is supported, choose it as your conclusion. Some explanations stay open on purpose.', 'Bir açıklama desteklendiğinde onu sonucun olarak seç. Bazı açıklamalar bilerek açık kalır.'),
      link('board', t('Open the evidence board', 'Kanıt panosunu aç')),
    ] as const,
    reconsider: () => [
      t('Your evidence does not carry this conclusion yet. Connect more cards, or choose another explanation.', 'Kanıtların bu sonucu henüz taşımıyor. Başka kartlar bağla ya da başka bir açıklama seç.'),
      link('board', t('Open the evidence board', 'Kanıt panosunu aç')),
    ] as const,
    decide: () => [
      t('Solved. Now go back in time: which single decision would have changed the outcome?', 'Çözüldü. Şimdi zamanda geri git: hangi tek karar sonucu değiştirirdi?'),
      <a key="decide" className="button" href={to('universe')} onClick={onDecide}>{t('Change a decision', 'Bir kararı değiştir')}</a>,
    ] as const,
    compare: () => [
      t('Your alternative timeline is ready. See what it changed, and what it did not.', 'Alternatif zaman çizelgen hazır. Neyi değiştirdiğini ve neyi değiştirmediğini gör.'),
      link('compare', t('Compare the two futures', 'İki geleceği karşılaştır')),
    ] as const,
  }[next.step]();

  return (
    <section className="guide" aria-label={t('Next step', 'Sıradaki adım')}>
      <p><b>{t('Next', 'Sırada')}</b> {text}</p>
      {action}
      <button className="quiet" onClick={() => setHints(false)}>{t('Hide tips', 'İpuçlarını gizle')}</button>
    </section>
  );
}
