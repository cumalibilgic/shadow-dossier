import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type CSSProperties, type PointerEvent } from 'react';
import { useApp, useMedia } from '../../AppContext';
import { DataGlyph, kindLabel, NodeShape, StatusMark } from '../../components/icons';
import { statusText } from '../../engine/comparisonEngine';
import type { Moment } from '../../engine/eventEngine';
import { nodeView } from '../../engine/scenarioEngine';
import type { Scenario } from '../../engine/types';
import { TRANSFER_LOOP, TRAVEL, useDeparture } from '../../motion';
import { edgePath, place, type EdgePath } from './geometry';

export interface Selection { kind: 'node' | 'edge'; id: string }

export interface Branch { gone: string[]; added: string[]; altered: string[]; side: 'original' | 'alternative' }

interface Props {
  scenario: Scenario;
  moment: Moment;
  selected?: Selection | null;
  onSelect?: (s: Selection | null) => void;
  highlight?: { edge?: string; node?: string } | null;
  /** Evidence cards still waiting to be examined, per node. */
  waiting?: Record<string, number>;
  /** Connections that differ between the two timelines, and which of the two this map shows. */
  branch?: Branch;
  label: string;
  compact?: boolean;
}

export function Graph({ scenario, moment, selected, onSelect, highlight, waiting = {}, branch, label, compact }: Props) {
  const { t, tx, lang, motion } = useApp();
  const narrow = useMedia('(max-width: 760px)');
  const portrait = narrow && !compact;
  const { x: left, y: top, W, H } = bounds(scenario, portrait, narrow && compact ? 130 : 85);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const [dragging, setDragging] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const uid = useId();
  const nodes = new Map(scenario.nodes.map((n) => [n.id, n]));
  const glyphs = new Map(scenario.dataTypes.map((d) => [d.id, d.glyph]));
  const interactive = !!onSelect;
  const currentEvent = moment.current?.occurred ? scenario.events[moment.cursor] : undefined;

  const zoom = (factor: number) =>
    setView((v) => {
      const k = Math.min(3, Math.max(1, v.k * factor));
      return clampView({ k, x: W / 2 - ((W / 2 - v.x) / v.k) * k, y: H / 2 - ((H / 2 - v.y) / v.k) * k }, W, H);
    });

  // React attaches wheel listeners as passive, so page scrolling could not be held back.
  useEffect(() => {
    const el = svg.current;
    if (!el || compact) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });

  // Shapes that cannot be seen should not cost anything.
  useEffect(() => {
    const el = svg.current;
    if (!el || !motion || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? el.unpauseAnimations() : el.pauseAnimations()));
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.unpauseAnimations();
    };
  }, [motion]);

  const spread = () => {
    const [a, b] = [...touches.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  };
  const down = (e: PointerEvent) => {
    if (compact) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (view.k > 1) drag.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const up = (e: PointerEvent) => {
    touches.current.delete(e.pointerId);
    drag.current = null;
    setDragging(false);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (touches.current.size === 2 && touches.current.has(e.pointerId)) {
      const before = spread();
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      drag.current = null;
      return zoom(spread() / before);
    }
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    drag.current = { x: e.clientX, y: e.clientY, moved: true };
    const scale = W / e.currentTarget.getBoundingClientRect().width;
    setView((v) => clampView({ ...v, x: v.x + dx * scale, y: v.y + dy * scale }, W, H));
  };
  const choose = (s: Selection) => () => onSelect?.(selected?.id === s.id && selected.kind === s.kind ? null : s);
  const pressable = (s: Selection, name: string) =>
    interactive
      ? {
          role: 'button', tabIndex: 0, 'data-id': `${s.kind}:${s.id}`, 'aria-label': name, 'aria-pressed': selected?.kind === s.kind && selected.id === s.id,
          onClick: choose(s),
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            choose(s)();
          },
        }
      : {};

  const chosenEdge = selected?.kind === 'edge' ? scenario.edges.find((e) => e.id === selected.id) : undefined;
  const chosenNode = selected?.kind === 'node' ? selected.id : undefined;
  /** Nodes at the other end of what is selected stay bright. */
  const near = new Set(chosenEdge ? [chosenEdge.from, chosenEdge.to]
    : scenario.edges.flatMap((e) => (e.from === chosenNode ? [e.to] : e.to === chosenNode ? [e.from] : [])));
  const receiver = scenario.edges.find((e) => e.id === currentEvent?.edge)?.to;

  return (
    <div className={`graph${compact ? ' compact' : ''}${branch ? ' diff' : ''}`}>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role={interactive ? 'group' : 'img'} aria-label={label}
        style={{ touchAction: view.k > 1 ? 'none' : 'pan-y', cursor: view.k > 1 ? 'grab' : undefined, '--travel': `${TRAVEL}s` } as CSSProperties}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
        <defs><radialGradient id={`${uid}now`}><stop offset="0" stopColor="var(--cyan)" stopOpacity=".34" /><stop offset="1" stopColor="var(--cyan)" stopOpacity="0" /></radialGradient></defs>
        <g className={dragging ? undefined : 'camera'} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k}) translate(${-left}px, ${-top}px)` }}>
          {/* One ring for every kind of data the node can read under the current settings. */}
          <g className="rings" aria-hidden="true">
            {scenario.nodes.map((n) => {
              const p = place(n, portrait);
              const readable = nodeView(scenario, n.id, moment.settings).access.filter((a) => a.readable).length;
              return Array.from({ length: readable }, (_, i) => <circle key={`${n.id}${i}`} cx={p.x} cy={p.y} r={58 + i * 15} opacity={0.5 - i * 0.12} />);
            })}
          </g>
          {scenario.edges.map((edge) => {
            const state = moment.edges[edge.id];
            const from = nodes.get(edge.from)!;
            const to = nodes.get(edge.to)!;
            const path = edgePath(edge, from, to, portrait);
            const mid = path.at(0.5);
            const tip = path.at(0.86);
            const isSelected = selected?.kind === 'edge' && selected.id === edge.id;
            const lit = isSelected || highlight?.edge === edge.id;
            const flowing = state.open && state.uses > 0;
            const showLabel = !compact && (lit || state.current || hover === edge.id);
            const change = branch?.gone.includes(edge.id) ? 'gone' : branch?.added.includes(edge.id) ? 'added' : branch?.altered.includes(edge.id) ? 'altered' : null;
            const changeText = change && (branch!.side === 'original'
              ? { gone: t('not used in the alternative', 'alternatifte kullanılmıyor'), added: t('used only in the alternative', 'yalnızca alternatifte kullanılıyor'), altered: t('different in the alternative', 'alternatifte farklı') }
              : { gone: t('no longer used in this branch', 'bu dalda artık kullanılmıyor'), added: t('new in this branch', 'bu dalda yeni'), altered: t('different in this branch', 'bu dalda farklı') })[change];
            const aside = !state.current && !lit && (chosenNode ? chosenNode !== edge.from && chosenNode !== edge.to : !!(chosenEdge || highlight?.edge));
            const name = [`${tx(from.label)} → ${tx(to.label)}: ${tx(edge.label)}`, statusText(state.status, lang), changeText].filter(Boolean).join(', ');
            return (
              <g key={edge.id} className={`edge ${state.status}${flowing ? ' used' : ''}${state.current ? ' current' : ''}${lit ? ' lit' : ''}${aside ? ' aside' : ''}${change ? ' differs' : ''}`}
                onPointerEnter={() => setHover(edge.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(edge.id)} onBlur={() => setHover(null)}
                {...pressable({ kind: 'edge', id: edge.id }, name)}>
                <path className="halo" d={path.d} />
                {state.current && <path key={`front${moment.cursor}`} className="front" d={path.d} pathLength={1} />}
                <path className="core" d={path.d} />
                {state.open && <path className="tip" d="M-7-6 3 0-7 6" transform={`translate(${tip.x} ${tip.y}) rotate(${path.angle(0.86)})`} />}
                {flowing && state.moved.map((c, i) => {
                  const glyph = <DataGlyph glyph={glyphs.get(c.type)!} readable={c.readable} />;
                  if (motion && state.current) return <Departing key={`${c.type}${moment.cursor}`} path={path} delay={i * 0.2}>{glyph}</Departing>;
                  const phase = (i / state.moved.length + 0.1) % 1;
                  const still = path.at(0.2 + phase * 0.55);
                  const duration = 9 * Math.max(0.7, path.length / 300);
                  return (
                    <g key={`${c.type}${motion}`} className={`particle${state.current ? '' : ' past'}`} transform={motion ? undefined : `translate(${still.x} ${still.y})`}>
                      <g transform={`scale(${state.current ? 1.2 : 0.78})`}>{glyph}</g>
                      {motion && <animateMotion dur={`${duration}s`} begin={`${-phase * duration}s`} repeatCount="indefinite" path={path.d} />}
                    </g>
                  );
                })}
                <g transform={`translate(${mid.x} ${mid.y})`}>
                  <StatusMark status={state.status} />
                  {change && <g transform="translate(17 13)"><g className={`change ${change}`}><rect x="-9" y="-9" width="18" height="18" rx="3" /><path d={{ gone: 'M-5 0h10', added: 'M-5 0h10M0-5v10', altered: 'M-5 2c2-6 4-6 5-2s3 4 5-2' }[change]} /></g></g>}
                  {showLabel && <text className="edge-label" y={-19}>{tx(edge.label)}</text>}
                </g>
                {interactive && <path className="hit" d={path.d} />}
              </g>
            );
          })}
          {scenario.nodes.map((n) => {
            const p = place(n, portrait);
            const active = currentEvent && (currentEvent.node === n.id || scenario.edges.some((e) => e.id === currentEvent.edge && e.to === n.id));
            const keeps = [...new Map(moment.persistent.filter((x) => x.node === n.id).map((x) => [`${x.type}${x.readable}`, x])).values()];
            const count = waiting[n.id] ?? 0;
            // Read in the order it is drawn: the label, then the number on the tag.
            const name = [tx(n.label), count ? t(`${count} evidence card(s) to examine`, `${count} kanıt kartı incelenmeyi bekliyor`) : '', kindLabel(n.kind, lang), keeps.length ? t(`keeps ${keeps.length} kind(s) of data`, `${keeps.length} tür veri saklıyor`) : ''].filter(Boolean).join(', ');
            const on = chosenNode === n.id || highlight?.node === n.id;
            const quiet = !!selected && !on && !near.has(n.id) && !active;
            return (
              <g key={n.id} className={`node ${n.kind}${on ? ' lit' : ''}${near.has(n.id) && !on ? ' near' : ''}${quiet ? ' aside' : ''}`} transform={`translate(${p.x} ${p.y})`} {...pressable({ kind: 'node', id: n.id }, name)}>
                {active && <circle r="92" fill={`url(#${uid}now)`} />}
                {receiver === n.id && <circle key={`in${moment.cursor}`} className="arrival" r="46" />}
                <circle className="focus-ring" r="48" />
                {on && <path className="reticle" d="M-56-40v-16h16M56-40v-16h-16M-56 24v16h16M56 24v16h-16" />}
                <g className="shape"><NodeShape kind={n.kind} /></g>
                {keeps.length > 0 && (
                  <g className="shelf" transform="translate(0 -54)">
                    <path d={`M${-keeps.length * 11} 11h${keeps.length * 22}`} />
                    {keeps.map((k, i) => <g key={i} transform={`translate(${(i - (keeps.length - 1) / 2) * 21} 0)`}><g className={k.event === moment.current?.eventId ? 'stored' : undefined}><DataGlyph glyph={glyphs.get(k.type)!} readable={k.readable} /></g></g>)}
                  </g>
                )}
                <text className="node-label" y="60">{`${tx(n.label)} `}</text>
                {count > 0 && <g className="tag" transform="translate(34 -30)"><path d="M-11-12h16l9 12-9 12h-16z" /><text x="-1" y="5.5">{count}</text></g>}
              </g>
            );
          })}
        </g>
      </svg>
      {!compact && (
        <div className="zoom" role="group" aria-label={t('Zoom', 'Yakınlaştırma')}>
          <button onClick={() => setView({ k: 1, x: 0, y: 0 })} disabled={view.k <= 1}>{t('Fit', 'Sığdır')}</button>
          <button onClick={() => zoom(1 / 1.35)} disabled={view.k <= 1} aria-label={t('Zoom out', 'Uzaklaştır')}>−</button>
          <button onClick={() => zoom(1.35)} disabled={view.k >= 3} aria-label={t('Zoom in', 'Yakınlaştır')}>+</button>
        </div>
      )}
    </div>
  );
}

/** Data on its way right now: it leaves the sender, arrives, and rests before it is shown again. */
function Departing({ path, delay, children }: { path: EdgePath; delay: number; children: ReactNode }) {
  const ref = useDeparture(delay);
  const arrive = TRAVEL / TRANSFER_LOOP;
  const timing = { dur: `${TRANSFER_LOOP}s`, begin: 'indefinite', repeatCount: 'indefinite' };
  return (
    <g ref={ref} className="particle now" opacity="0">
      <g transform="scale(1.3)">{children}</g>
      <animateMotion {...timing} path={path.d} calcMode="spline" keyPoints="0;1;1" keyTimes={`0;${arrive};1`} keySplines=".4 0 .4 1;0 0 1 1" />
      <animate {...timing} attributeName="opacity" values="0;1;1;0;0" keyTimes={`0;.05;${arrive - 0.04};${arrive + 0.03};1`} />
    </g>
  );
}

/** The area the nodes occupy, with room for labels, shelves and curves. */
function bounds(scenario: Scenario, portrait: boolean, side: number) {
  const points = scenario.nodes.map((n) => place(n, portrait));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs) - side;
  const y = Math.min(...ys) - 82;
  return { x, y, W: Math.max(500, Math.max(...xs) + side - x), H: Math.max(320, Math.max(...ys) + 82 - y) };
}

function clampView(v: { k: number; x: number; y: number }, W: number, H: number) {
  return { k: v.k, x: Math.min(0, Math.max(W * (1 - v.k), v.x)), y: Math.min(0, Math.max(H * (1 - v.k), v.y)) };
}
