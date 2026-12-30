import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/*
 * Timing that has to agree between scripts and drawings. Everything else about motion is
 * in the CSS tokens. Motion only shows what the engine has already decided.
 */

/** How long data travels from sender to receiver, in seconds. */
export const TRAVEL = 1.4;
/** A transfer repeats after a short rest, so departure and arrival stay recognisable. */
export const TRANSFER_LOOP = 2.6;
/** Playback stays on a moment a little longer than one transfer takes. */
export const PLAY_STEP = 2400;

const subscribe = (notify: () => void) => {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
};
export const useTabHidden = (): boolean => useSyncExternalStore(subscribe, () => document.hidden, () => false);

/** Steps through `count` moments, holds the last one and starts again. Returns null while it is not running. */
export function useStory(count: number, running: boolean, key: string): number | null {
  const hidden = useTabHidden();
  const [at, setAt] = useState({ key, step: 0 });
  const step = at.key === key ? at.step : 0;
  useEffect(() => {
    if (!running || hidden || count < 2) return;
    const last = step >= count - 1;
    const timer = setTimeout(() => setAt({ key, step: last ? 0 : step + 1 }), last ? PLAY_STEP * 2 : PLAY_STEP);
    return () => clearTimeout(timer);
  }, [running, hidden, count, step, key]);
  return running && count > 1 ? step : null;
}

/** Starts the SMIL animations inside an element from their beginning when it appears. */
export function useDeparture(delay: number) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    ref.current?.querySelectorAll<SVGAnimationElement>('animate, animateMotion').forEach((a) => a.beginElementAt?.(delay));
  }, [delay]);
  return ref;
}
