import type { Edge, ScenarioNode } from '../../engine/types';

export interface Point { x: number; y: number }

export const NODE_RADIUS = 47;

/** On narrow screens the map is turned on its diagonal, so nodes stay large enough to tap. */
export const place = (n: Point, portrait: boolean): Point => (portrait ? { x: n.y, y: n.x } : { x: n.x, y: n.y });

export interface EdgePath { d: string; at: (t: number) => Point; angle: (t: number) => number; length: number }

export function edgePath(edge: Pick<Edge, 'bend'>, from: ScenarioNode, to: ScenarioNode, portrait: boolean): EdgePath {
  const a = place(from, portrait);
  const b = place(to, portrait);
  const bend = (edge.bend ?? 0) * (portrait ? -1 : 1);
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const c = {
    x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * bend * 2,
    y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * bend * 2,
  };
  const trim = (p: Point): Point => {
    const d = Math.hypot(c.x - p.x, c.y - p.y) || 1;
    const r = Math.min(NODE_RADIUS, d * 0.8);
    return { x: p.x + ((c.x - p.x) / d) * r, y: p.y + ((c.y - p.y) / d) * r };
  };
  const s = trim(a);
  const e = trim(b);
  const mix = (t: number, k: 'x' | 'y') => (1 - t) ** 2 * s[k] + 2 * (1 - t) * t * c[k] + t ** 2 * e[k];
  const slope = (t: number, k: 'x' | 'y') => 2 * (1 - t) * (c[k] - s[k]) + 2 * t * (e[k] - c[k]);
  const r = (n: number) => Math.round(n * 10) / 10;
  return {
    d: `M${r(s.x)} ${r(s.y)}Q${r(c.x)} ${r(c.y)} ${r(e.x)} ${r(e.y)}`,
    at: (t) => ({ x: mix(t, 'x'), y: mix(t, 'y') }),
    angle: (t) => (Math.atan2(slope(t, 'y'), slope(t, 'x')) * 180) / Math.PI,
    length,
  };
}
