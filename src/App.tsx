import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useApp } from './AppContext';
import { Logo } from './components/icons';
import { CaseView, type CaseTab } from './features/cases/CaseView';
import { Home } from './features/home/Home';
import { ConceptNetwork } from './features/network/ConceptNetwork';
import { Studio } from './features/studio/Studio';

const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify);
  return () => removeEventListener('hashchange', notify);
};

export function App() {
  const { t, lang, setLang, motion, setMotion, scenarios, tx, storageWorks } = useApp();
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => '');
  const [page = '', id = '', tab = ''] = hash.replace(/^#\/?/, '').split('/').map(safeDecode);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const scenario = page === 'case' ? scenarios.find((s) => s.id === id) : undefined;

  useEffect(() => {
    if (first.current) first.current = false;
    else {
      main.current?.focus({ preventScroll: true });
      scrollTo(0, 0);
    }
  }, [page, id]);

  const heading = scenario ? tx(scenario.title) : page === 'studio' ? t('Case studio', 'Vaka stüdyosu') : page === 'network' ? t('Concept network', 'Kavram ağı') : '';
  useEffect(() => void (document.title = heading ? `${heading} · Shadow Dossier` : 'Shadow Dossier'), [heading]);

  const nav = [
    { href: '#/', label: t('Cases', 'Vakalar'), on: page === '' || page === 'case' },
    { href: '#/network', label: t('Concepts', 'Kavramlar'), on: page === 'network' },
    { href: '#/studio', label: t('Studio', 'Stüdyo'), on: page === 'studio' },
  ];

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{t('Skip to content', 'İçeriğe geç')}</a>
      <header className="topbar">
        <a className="brand" href="#/"><Logo /> <span>Shadow Dossier</span></a>
        <nav aria-label={t('Main', 'Ana menü')}>
          {nav.map((n) => <a key={n.href} href={n.href} aria-current={n.on ? 'page' : undefined}>{n.label}</a>)}
        </nav>
        <div className="topbar-tools">
          <button className="quiet motion-toggle" onClick={() => setMotion(!motion)}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d={motion ? 'M4 3v10M12 3v10' : 'M4 2.5 13 8l-9 5.5z'} /></svg>
            {motion ? t('Pause motion', 'Hareketi durdur') : t('Play motion', 'Hareketi başlat')}
          </button>
          <div className="segmented" role="group" aria-label={t('Language', 'Dil')}>
            <button lang="en" aria-label="EN, English" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>EN</button>
            <button lang="tr" aria-label="TR, Türkçe" aria-pressed={lang === 'tr'} onClick={() => setLang('tr')}>TR</button>
          </div>
        </div>
      </header>
      {!storageWorks && <p className="notice" role="status">{t('This browser is not saving data, so progress will be lost when you close the page.', 'Bu tarayıcı veri saklamıyor; sayfayı kapatınca ilerlemen kaybolur.')}</p>}
      <main id="main" ref={main} tabIndex={-1}>
        {scenario ? <CaseView key={scenario.id} scenario={scenario} tab={(['board', 'compare', 'report'].includes(tab) ? tab : 'universe') as CaseTab} />
          : page === 'case' ? <section className="page"><h1>{t('No such case', 'Böyle bir vaka yok')}</h1><p>{t('It may have been deleted, or saved in another browser.', 'Silinmiş ya da başka bir tarayıcıda kaydedilmiş olabilir.')}</p><a className="button" href="#/">{t('See all cases', 'Bütün vakaları gör')}</a></section>
          : page === 'network' ? <ConceptNetwork selected={id} />
          : page === 'studio' ? <Studio />
          : <Home />}
      </main>
      <footer className="footer">
        <p>{t('Every person, company and event here is fictional. The cases are simplified models, not security audits. Nothing you do leaves this browser.', 'Buradaki bütün kişiler, şirketler ve olaylar kurgusaldır. Vakalar basitleştirilmiş modellerdir, güvenlik denetimi değildir. Yaptığın hiçbir şey bu tarayıcıdan çıkmaz.')}</p>
        <p><a href="./THIRD-PARTY-LICENSES.txt">{t('Font and library licences', 'Yazı tipi ve kitaplık lisansları')}</a></p>
      </footer>
    </>
  );
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return '';
  }
}
