import { useApp } from '../../AppContext';
import { download } from '../../components/download';
import { SourceList } from '../../components/SourceList';
import { resolveSource } from '../../data/sources';
import { buildReport, statusLabel, toMarkdown } from '../../engine/reportGenerator';
import type { Scenario } from '../../engine/types';

export function ReportView({ scenario }: { scenario: Scenario }) {
  const { t, lang, progressOf, updateProgress, resetProgress } = useApp();
  const progress = progressOf(scenario);
  const r = buildReport(scenario, progress, lang, resolveSource);
  const file = `shadow-dossier-${scenario.id}-${lang}`;
  const list = (items: string[]) => (items.length ? <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="muted">{t('None', 'Yok')}</p>);
  return (
    <div className="report-page">
      <aside className="report-tools">
        <p>{r.complete ? t('The case is solved. The report is ready.', 'Vaka çözüldü. Rapor hazır.') : t('This is a draft. It fills in as you examine evidence and reach a conclusion.', 'Bu bir taslak. Kanıtları inceleyip sonuca vardıkça dolar.')}</p>
        <label className="field"><span>{t('Your reasoning, in your own words', 'Kendi sözlerinle gerekçen')}</span>
          <textarea rows={5} maxLength={2000} value={progress.note} onChange={(e) => updateProgress(scenario, (p) => ({ ...p, note: e.target.value }))} /></label>
        <button className="primary" onClick={() => download(`${file}.md`, 'text/markdown', toMarkdown(r))}>{t('Download Markdown', 'Markdown indir')}</button>
        <button onClick={() => download(`${file}.json`, 'application/json', JSON.stringify(r, null, 2))}>{t('Download JSON', 'JSON indir')}</button>
        <button className="quiet" onClick={() => confirm(t('Clear all progress in this case?', 'Bu vakadaki bütün ilerleme silinsin mi?')) && resetProgress(scenario.id)}>{t('Start this case over', 'Vakaya baştan başla')}</button>
      </aside>
      <article className="report">
        <p className="evidence-meta"><b>{t('Case', 'Vaka')} {r.case.number}</b> {r.complete ? t('Closed', 'Kapandı') : t('Draft', 'Taslak')}</p>
        <h2>{r.case.title}</h2>
        <p className="lead">{r.case.question}</p>
        <h3>{t('Conclusion', 'Sonuç')}</h3>
        {r.conclusion ? <><p><b>{r.conclusion.statement}</b> ({statusLabel(r.conclusion.status, lang)})</p><p>{r.conclusion.explanation}</p><p>{t('Speaks for it', 'Destekleyen')}: {r.conclusion.supporting.join(', ') || t('none', 'yok')}. {t('Speaks against it', 'Çelişen')}: {r.conclusion.contradicting.join(', ') || t('none', 'yok')}.</p></> : <p className="muted">{t('No conclusion yet.', 'Henüz bir sonuç yok.')}</p>}
        {r.note.trim() && <><h3>{t('Investigator’s note', 'Araştırmacının notu')}</h3><p className="note">{r.note}</p></>}
        <h3>{t('Examined evidence', 'İncelenen kanıtlar')}</h3>
        {list(r.evidence.map((e) => `${e.id}, ${e.time}, ${e.source} (${e.foundAt}): ${e.title}. ${e.observation}`))}
        <h3>{t('What stays uncertain', 'Belirsiz kalan noktalar')}</h3>
        {list(r.uncertain)}
        <h3>{t('Original timeline', 'Özgün zaman çizelgesi')}</h3>
        {list(r.originalTimeline.map((e) => `${e.time} ${e.title}`))}
        <h3>{t('Original data paths', 'Özgün veri yolları')}</h3>
        {list(r.originalPaths.map((p) => `${p.path}: ${p.data.join(', ')}; ${p.status}`))}
        <h3>{t('Alternative timeline', 'Alternatif zaman çizelgesi')}</h3>
        {r.alternative ? <><p>{t('Branches from', 'Ayrıldığı an')}: {r.alternative.from}</p>{list(r.alternative.settings.map((s) => `${s.name}: ${s.from} → ${s.to}`))}{list(r.alternative.effects.map((e) => e.text))}<h4>{t('What stayed the same', 'Neler aynı kaldı')}</h4>{list(r.alternative.unchanged)}</> : <p className="muted">{t('No alternative was tried.', 'Alternatif denenmedi.')}</p>}
        <h3>{t('Further reading', 'İlgili eğitim kaynakları')}</h3>
        <SourceList refs={scenario.sources} />
        <h3>{t('Limits of this model', 'Modelin sınırları')}</h3>
        {list(r.limitations)}
        <p className="small">{t('Everything in this report is fictional. It describes a simplified model, not a security audit.', 'Bu rapordaki her şey kurgusaldır. Basitleştirilmiş bir modeli anlatır, güvenlik denetimi değildir.')}</p>
      </article>
    </div>
  );
}
