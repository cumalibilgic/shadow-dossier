import { useApp, useMedia } from '../../AppContext';
import { SourceList } from '../../components/SourceList';
import { CONCEPTS } from '../../data/concepts';
import { place } from '../graph/geometry';

export function ConceptNetwork({ selected }: { selected: string }) {
  const { t, tx, scenarios } = useApp();
  const portrait = useMedia('(max-width: 760px)');
  const concept = CONCEPTS.find((c) => c.id === selected) ?? CONCEPTS[0];
  const near = new Set(CONCEPTS.filter((c) => c.related.includes(concept.id)).map((c) => c.id).concat(concept.related));
  const cases = scenarios.filter((s) => concept.cases.includes(s.id));
  const pairs = CONCEPTS.flatMap((a) => a.related.map((b) => [a, CONCEPTS.find((c) => c.id === b)!] as const));
  return (
    <div className="network">
      <header><h1>{t('Concept network', 'Kavram ağı')}</h1><p>{t('The ideas behind the cases, and how they lean on each other.', 'Vakaların arkasındaki fikirler ve birbirleriyle ilişkileri.')}</p></header>
      <svg viewBox={portrait ? '20 120 640 800' : '100 20 880 625'} role="group" aria-label={t('Concepts', 'Kavramlar')}>
        {pairs.map(([a, b]) => {
          const p = place(a, portrait);
          const q = place(b, portrait);
          return <path key={a.id + b.id} className={`tie${a === concept || b === concept ? ' lit' : ''}`} d={`M${p.x} ${p.y}L${q.x} ${q.y}`} />;
        })}
        {CONCEPTS.map((c) => {
          const p = place(c, portrait);
          const lines = tx(c.label).split(' ').reduce<string[]>((l, w) => (l.length && (l.at(-1) + w).length < 11 ? [...l.slice(0, -1), `${l.at(-1)} ${w}`] : [...l, w]), []);
          return (
            <a key={c.id} href={`#/network/${c.id}`} className={`concept${c === concept ? ' on' : near.has(c.id) ? ' near' : ''}`} aria-current={c === concept ? 'true' : undefined} aria-label={tx(c.label)}>
              <circle cx={p.x} cy={p.y} r="56" />
              {c.cases.length > 0 && <circle className="inner" cx={p.x} cy={p.y} r="49" />}
              <text x={p.x} y={p.y - (lines.length - 1) * 9.5 + 6}>{lines.map((l, i) => <tspan key={l} x={p.x} dy={i ? 19 : 0}>{`${l} `}</tspan>)}</text>
            </a>
          );
        })}
      </svg>
      <article className="concept-detail" aria-live="polite">
        <h2>{tx(concept.label)}</h2>
        <p className="lead">{tx(concept.summary)}</p>
        <h3>{t('A fictional example', 'Kurgusal bir örnek')}</h3>
        <p>{tx(concept.example)}</p>
        <h3>{t('See it in a case', 'Bir vakada gör')}</h3>
        {cases.length ? <ul className="plain">{cases.map((s) => <li key={s.id}><a href={`#/case/${s.id}/universe`}>{s.number} {tx(s.title)}</a></li>)}</ul> : <p className="muted">{t('No case covers this yet. You could build one in the studio.', 'Henüz bunu işleyen bir vaka yok. Stüdyoda sen kurabilirsin.')}</p>}
        <h3>{t('Sources', 'Kaynaklar')}</h3>
        <SourceList refs={concept.sources} />
      </article>
    </div>
  );
}
