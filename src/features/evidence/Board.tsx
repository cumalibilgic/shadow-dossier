import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { useApp, useMedia } from '../../AppContext';
import { evaluateHypothesis, judge, linkedEvidence, linkMeaning, toggleLink, type HypothesisStatus, type LinkMeaning } from '../../engine/evidenceEvaluator';
import { statusLabel } from '../../engine/reportGenerator';
import type { Link, Scenario } from '../../engine/types';
import { EvidenceCard } from './EvidenceCard';

const MEANING_SIGN: Record<LinkMeaning, string> = { supports: '+', contradicts: '×', context: '~', neutral: '0', related: '=', unrelated: '?' };
const STATUS_SIGN: Record<HypothesisStatus, string> = { unexamined: '·', insufficient: '?', supported: '+', contradicted: '×' };

export function Board({ scenario }: { scenario: Scenario }) {
  const { t, tx, lang, motion, progressOf, updateProgress } = useApp();
  const progress = progressOf(scenario);
  const { links, positions } = progress;
  const wide = useMedia('(min-width: 1000px)');
  const [from, setFrom] = useState<string | null>(null);
  const [last, setLast] = useState<Link | null>(null);
  const [lines, setLines] = useState<{ key: string; link: Link; d: string; x: number; y: number; meaning: LinkMeaning }[]>([]);
  /** The card or explanation under the pointer or holding the focus. Its connections stand out. */
  const [spot, setSpot] = useState<string | null>(null);
  const [live, setLive] = useState<{ id: string; x: number; y: number } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const verdictHeading = useRef<HTMLHeadingElement>(null);
  const [judged, setJudged] = useState(0);
  /** For when the pressed button is about to disappear. */
  const focusCard = (id: string) => board.current?.querySelector<HTMLElement>(`[data-card="${CSS.escape(id)}"] h3`)?.focus();
  // The verdict appears above the board, so bring the reader and the keyboard to it.
  useEffect(() => {
    if (!judged) return;
    verdictHeading.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: motion ? 'smooth' : 'auto' });
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- switching motion on must not scroll the page
  }, [judged]);
  const grab = useRef<{ id: string; x: number; y: number; ox: number; oy: number } | null>(null);

  const cardTitle = (id: string) => {
    const e = scenario.evidence.find((x) => x.id === id);
    return e ? `${e.id} ${tx(e.title)}` : tx(scenario.hypotheses.find((h) => h.id === id)!.statement);
  };
  const offset = (id: string) => (live?.id === id ? live : positions[id]) ?? { x: 0, y: 0 };

  useLayoutEffect(() => {
    const el = board.current;
    if (!el || !wide) return setLines([]);
    const draw = () => {
      const base = el.getBoundingClientRect();
      const box = (id: string) => el.querySelector(`[data-card="${CSS.escape(id)}"]`)?.getBoundingClientRect();
      const cardsEnd = el.querySelector('.cards')!.getBoundingClientRect().right;
      setLines(links.flatMap((l) => {
        const a = box(l.from);
        const b = box(l.to);
        if (!a || !b) return [];
        const toHypothesis = scenario.hypotheses.some((h) => h.id === l.to);
        const p = (r: DOMRect, right: boolean | null) => ({ x: (right === null ? r.left + r.width / 2 : right ? r.right : r.left) - base.left, y: (right === null ? r.top + r.height / 2 : r.top + Math.min(r.height / 2, 80)) - base.top });
        const s = p(a, toHypothesis ? true : null);
        const e = p(b, toHypothesis ? false : null);
        const pull = toHypothesis ? Math.max(30, Math.abs(e.x - s.x) / 2) : 0;
        const d = toHypothesis ? `M${s.x} ${s.y}C${s.x + pull} ${s.y} ${e.x - pull} ${e.y} ${e.x} ${e.y}` : `M${s.x} ${s.y}L${e.x} ${e.y}`;
        // The mark sits halfway, or past the cards when the line has to run behind one.
        const at = toHypothesis && a.right < cardsEnd - 20 ? 0.88 : 0.5;
        const along = (from: number, c1: number, c2: number, to: number) => (1 - at) ** 3 * from + 3 * (1 - at) ** 2 * at * c1 + 3 * (1 - at) * at ** 2 * c2 + at ** 3 * to;
        return [{ key: `${l.from}-${l.to}`, link: l, d, x: along(s.x, s.x + pull, e.x - pull, e.x), y: along(s.y, s.y, e.y, e.y), meaning: linkMeaning(scenario, l).meaning }];
      }));
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    el.querySelectorAll('[data-card]').forEach((c) => observer.observe(c));
    return () => observer.disconnect();
  }, [links, positions, live, wide, scenario, lang, progress.examined.length]);

  const connect = (to: string) => {
    if (!from || from === to) return setFrom(null);
    // Links always start at an evidence card.
    const link = { from, to };
    const exists = links.some((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from));
    updateProgress(scenario, (p) => ({ ...p, links: toggleLink(p.links, from, to), conclusion: null }));
    setLast(exists ? null : link);
    setFrom(null);
  };
  const cancel = () => {
    if (from) focusCard(from);
    setFrom(null);
  };
  const unlink = (l: Link, card: string) => {
    focusCard(card);
    updateProgress(scenario, (p) => ({ ...p, links: toggleLink(p.links, l.from, l.to), conclusion: null }));
    setLast(null);
  };

  const drag = (id: string) =>
    wide ? {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if ((e.target as HTMLElement).closest('button, a')) return;
        const o = offset(id);
        grab.current = { id, x: e.clientX, y: e.clientY, ox: o.x, oy: o.y };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const g = grab.current;
        if (!g) return;
        const el = e.currentTarget;
        const base = board.current!;
        const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
        setLive({
          id,
          x: clamp(g.ox + e.clientX - g.x, -el.offsetLeft, base.clientWidth - el.offsetLeft - el.offsetWidth),
          y: clamp(g.oy + e.clientY - g.y, -el.offsetTop, base.clientHeight - el.offsetTop - el.offsetHeight),
        });
      },
      onPointerUp: () => {
        if (live) updateProgress(scenario, (p) => ({ ...p, positions: { ...p.positions, [live.id]: { x: live.x, y: live.y } } }));
        grab.current = null;
        setLive(null);
      },
      onPointerCancel: () => { grab.current = null; setLive(null); },
    } : {};

  const chips = (list: Link[], self: string) => list.length > 0 && (
    <ul className="chips">
      {list.map((l) => {
        const other = l.from === self ? l.to : l.from;
        const { meaning } = linkMeaning(scenario, l);
        return <li key={`${l.from}${l.to}`} className={meaning}><span>{scenario.evidence.some((e) => e.id === other) ? other : cardTitle(other)}: {meaningLabel(meaning, t)}</span><button aria-label={t(`Remove link to ${cardTitle(other)}`, `Bağlantıyı kaldır: ${cardTitle(other)}`)} onClick={() => unlink(l, self)}>×</button></li>;
      })}
    </ul>
  );

  const spotting = (id: string) => ({
    onPointerEnter: () => setSpot(id), onPointerLeave: () => setSpot(null), onFocus: () => setSpot(id), onBlur: () => setSpot(null),
  });
  const tied = (id: string) => !!spot && spot !== id && links.some((l) => (l.from === id && l.to === spot) || (l.to === id && l.from === spot));
  const verdict = progress.conclusion ? judge(scenario, links, progress.conclusion) : null;
  const lastMeaning = last && linkMeaning(scenario, last);
  const route = `#/case/${encodeURIComponent(scenario.id)}`;

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape is a shortcut; Cancel does the same
    <div className="board-page" onKeyDown={(e) => { if (e.key === 'Escape' && from) cancel(); }}>
      <div className="board-guide" role="status">
        {from ? (
          <><p>{t(`What does ${cardTitle(from)} relate to? Pick another card or an explanation.`, `${cardTitle(from)} neyle ilgili? Başka bir kart ya da bir açıklama seç.`)}</p><button onClick={cancel}>{t('Cancel', 'Vazgeç')}</button></>
        ) : last && lastMeaning ? (
          <p key={`${last.from}${last.to}`} className={`feedback ${lastMeaning.meaning}`}><span className="sign" aria-hidden="true">{MEANING_SIGN[lastMeaning.meaning]}</span> <b>{cardTitle(last.from)} ↔ {cardTitle(last.to)}.</b> {lastMeaning.why ? tx(lastMeaning.why) : meaningText(lastMeaning.meaning, t)}</p>
        ) : (
          <p>{t('Examine the cards, then connect each one to the explanations it speaks for or against. The status of an explanation depends only on what you connect.', 'Kartları incele, sonra her birini desteklediği ya da çürüttüğü açıklamalara bağla. Bir açıklamanın durumu yalnızca bağladığın kanıtlara göre belirlenir.')}</p>
        )}
      </div>

      {verdict && (
        <section className={`verdict ${verdict.accepted ? 'accepted' : 'rejected'}`} aria-label={t('Verdict', 'Değerlendirme')}>
          <h2 ref={verdictHeading} tabIndex={-1}>{verdict.accepted ? t('Your evidence holds up', 'Kanıtların bu sonucu taşıyor') : verdict.evaluation.status === 'contradicted' ? t('Your own evidence speaks against this', 'Kendi kanıtların bununla çelişiyor') : t('Not proven yet', 'Henüz kanıtlanmadı')}</h2>
          <p>{tx(verdict.explanation)}</p>
          {verdict.accepted && verdict.stillOpen.length > 0 && <><h3>{t('Not ruled out by what you connected', 'Bağladığın kanıtların elemediği')}</h3><ul>{verdict.stillOpen.map((id) => <li key={id}>{cardTitle(id)}</li>)}</ul></>}
          {verdict.accepted && <p className="actions"><a className="button primary" href={`${route}/compare`}>{t('Try a different decision', 'Farklı bir karar dene')}</a> <a className="button" href={`${route}/report`}>{t('Open the report', 'Raporu aç')}</a></p>}
        </section>
      )}

      <div className={`board${from ? ' linking' : ''}`} ref={board}>
        <svg className="threads" aria-hidden="true">{lines.map((l) => {
          const isNew = !!last && l.link.from === last.from && l.link.to === last.to;
          const quiet = !!spot && lines.some((x) => x.link.from === spot || x.link.to === spot) && l.link.from !== spot && l.link.to !== spot;
          return (
            <g key={l.key} className={`thread ${l.meaning}${isNew ? ' drawn' : ''}${quiet ? ' aside' : ''}`}>
              {isNew && motion && <path className="pen" d={l.d} pathLength={1} />}
              <path d={l.d} />
              <g className="knot" transform={`translate(${l.x} ${l.y})`}><circle r="10" /><text y="5">{MEANING_SIGN[l.meaning]}</text></g>
            </g>
          );
        })}</svg>
        <section className="cards" aria-label={t('Evidence', 'Kanıtlar')}>
          {scenario.evidence.map((e) => {
            const seen = progress.examined.includes(e.id);
            const o = offset(e.id);
            return (
              <div key={e.id} data-card={e.id} className={`card-slot${from === e.id ? ' picked' : ''}${live?.id === e.id ? ' dragging' : ''}${tied(e.id) ? ' tied' : ''}`} {...spotting(e.id)} style={wide ? { transform: `translate(${o.x}px, ${o.y}px)` } : undefined} {...(seen ? drag(e.id) : {})}>
                <EvidenceCard scenario={scenario} evidence={e}>
                  {chips(links.filter((l) => (l.from === e.id || l.to === e.id) && scenario.evidence.some((x) => x.id === l.to)), e.id)}
                  {from && from !== e.id ? <button className="on-paper" onClick={() => connect(e.id)}>{t('Connect here', 'Buraya bağla')}</button>
                    : <button className="on-paper" onClick={() => { setFrom(from ? null : e.id); setLast(null); }}>{from ? t('Stop connecting', 'Bağlamayı bırak') : t('Connect', 'Bağla')}</button>}
                </EvidenceCard>
              </div>
            );
          })}
        </section>
        <section className="hypotheses" aria-label={t('Possible explanations', 'Olası açıklamalar')}>
          <h2>{t('Possible explanations', 'Olası açıklamalar')}</h2>
          {scenario.hypotheses.map((h) => {
            const linked = linkedEvidence(links, h.id);
            const e = evaluateHypothesis(h, linked);
            const against = scenario.evidence.filter((x) => progress.examined.includes(x.id) && !linked.includes(x.id) && x.contradicts.includes(h.id));
            return (
              <article key={h.id} data-card={h.id} className={`hypothesis ${e.status}${tied(h.id) ? ' tied' : ''}`} {...spotting(h.id)}>
                <h3 tabIndex={-1}>{tx(h.statement)}</h3>
                <p className="status" key={e.status}><span aria-hidden="true">{STATUS_SIGN[e.status]}</span> {statusLabel(e.status, lang)}</p>
                {e.decidedBy.length > 0 && <p className="settled">{e.decidedBy.length > 1 ? t(`Settled by ${e.decidedBy.join(' and ')} together.`, `Bunu ${e.decidedBy.join(' ve ')} birlikte belirliyor.`) : t(`Settled by ${e.decidedBy[0]}.`, `Bunu ${e.decidedBy[0]} belirliyor.`)}</p>}
                {chips(links.filter((l) => l.to === h.id), h.id)}
                {e.status === 'insufficient' && <p>{tx(h.explain.insufficient)}</p>}
                {e.status === 'supported' && against.length > 0 && <p>{t('A card you have examined speaks against this, and you have not connected it.', 'İncelediğin bir kart bununla çelişiyor ama onu bağlamadın.')}</p>}
                {from ? <button className="primary" onClick={() => connect(h.id)}>{linked.includes(from) ? t('Remove this link', 'Bu bağlantıyı kaldır') : t('Connect here', 'Buraya bağla')}</button>
                  : <button disabled={!linked.length} onClick={() => { updateProgress(scenario, (p) => ({ ...p, conclusion: h.id })); setJudged((n) => n + 1); }}>{t('This is my conclusion', 'Sonucum bu')}</button>}
              </article>
            );
          })}
        </section>
      </div>
      {Object.keys(positions).length > 0 && wide && <button className="quiet" onClick={() => updateProgress(scenario, (p) => ({ ...p, positions: {} }))}>{t('Tidy the cards', 'Kartları düzenle')}</button>}
    </div>
  );
}

type T = (en: string, tr: string) => string;
const meaningLabel = (m: LinkMeaning, t: T) =>
  ({ supports: t('speaks for', 'destekliyor'), contradicts: t('speaks against', 'çelişiyor'), context: t('gives context', 'bağlam veriyor'), neutral: t('no bearing', 'ilgisi yok'), related: t('related', 'ilişkili'), unrelated: t('no link in the model', 'modelde bağ yok') })[m];
const meaningText = (m: LinkMeaning, t: T) =>
  ({
    supports: t('This card speaks for that explanation.', 'Bu kart o açıklamayı destekliyor.'),
    contradicts: t('This card speaks against that explanation.', 'Bu kart o açıklamayla çelişiyor.'),
    context: t('Relevant, but it only decides something together with other cards.', 'İlgili, ama ancak başka kartlarla birlikte belirleyici olur.'),
    neutral: t('This card says nothing for or against that explanation.', 'Bu kart o açıklamanın ne lehine ne aleyhine bir şey söylüyor.'),
    related: t('The model links these two.', 'Model bu ikisini birbirine bağlıyor.'),
    unrelated: t('The model defines no link between these two. Happening close together in time does not make one the cause of the other.', 'Model bu ikisi arasında bir bağ tanımlamıyor. Yakın zamanlarda olmaları, birinin diğerine neden olduğu anlamına gelmez.'),
  })[m];
