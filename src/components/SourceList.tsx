import { useApp } from '../AppContext';
import { resolveSource } from '../data/sources';
import type { InlineSource } from '../engine/types';

export function SourceList({ refs }: { refs: (string | InlineSource)[] }) {
  const { t } = useApp();
  const sources = refs.flatMap((r) => resolveSource(r) ?? []);
  if (!sources.length) return <p className="muted">{t('No sources listed.', 'Kaynak belirtilmemiş.')}</p>;
  return (
    <ul className="plain sources">
      {sources.map((s) => (
        <li key={s.id}>
          <a href={s.url} target="_blank" rel="noopener noreferrer" lang={s.language}>{s.title}</a>
          <span className="muted"> {s.publisher}{s.language === 'en' && t('', ', İngilizce')}{s.language === 'tr' && t(', in Turkish', '')}</span>
        </li>
      ))}
    </ul>
  );
}
