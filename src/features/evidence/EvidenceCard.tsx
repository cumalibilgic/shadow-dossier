import { useRef, useState, type ReactNode } from 'react';
import { useApp } from '../../AppContext';
import { isUnlocked } from '../../engine/evidenceEvaluator';
import type { Evidence, Scenario } from '../../engine/types';

export function EvidenceCard({ scenario, evidence, children }: { scenario: Scenario; evidence: Evidence; children?: ReactNode }) {
  const { t, tx, progressOf, updateProgress } = useApp();
  const { examined } = progressOf(scenario);
  const heading = useRef<HTMLHeadingElement>(null);
  const [opened, setOpened] = useState(false);
  const seen = examined.includes(evidence.id);
  const node = scenario.nodes.find((n) => n.id === evidence.node)!;
  if (!seen && !isUnlocked(scenario, evidence, examined)) {
    const left = scenario.evidence.filter((e) => e.stage < evidence.stage && !examined.includes(e.id)).length;
    return (
      <article className="evidence locked">
        <p className="evidence-meta"><b>{evidence.id}</b></p>
        <p>{t(`Opens after you examine ${left} earlier card(s).`, `Önceki ${left} kartı inceleyince açılır.`)}</p>
      </article>
    );
  }
  return (
    <article className={`evidence${seen ? ' seen' : ''}${opened ? ' opened' : ''}`}>
      <p className="evidence-meta"><b>{evidence.id}</b> <time>{evidence.time}</time> <span>{tx(evidence.source)}</span></p>
      <h3 ref={heading} tabIndex={-1}>{tx(evidence.title)}</h3>
      {seen ? (
        <>
          <p>{tx(evidence.observation)}</p>
          <p className="evidence-where">{t('Found at', 'Bulunduğu yer')}: {tx(node.label)}</p>
          {children}
        </>
      ) : (
        <button className="on-paper" onClick={() => {
          setOpened(true);
          updateProgress(scenario, (p) => ({ ...p, examined: [...new Set([...p.examined, evidence.id])] }));
          // This button disappears; keep keyboard focus on the card it opened.
          heading.current?.focus();
        }}>{t('Examine', 'İncele')}</button>
      )}
    </article>
  );
}
