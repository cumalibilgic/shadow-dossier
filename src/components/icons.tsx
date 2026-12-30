import type { EdgeStatus, Glyph, Lang, NodeKind } from '../engine/types';

export const Logo = () => (
  <svg className="logo" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M6 33V11h13l4 5h19v17" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    <path d="M6 41h36" stroke="var(--cyan)" strokeWidth="3" strokeDasharray="3 5" strokeLinecap="round" />
    <circle cx="24" cy="27" r="4" fill="var(--cyan)" />
  </svg>
);

/** One silhouette per kind of node, drawn around 0,0 in a box of about 72 units. */
export function NodeShape({ kind }: { kind: NodeKind }) {
  switch (kind) {
    case 'person':
      return <g><path className="body" d="M-31 31c0-19 13-28 31-28s31 9 31 28z" /><circle className="body" cy="-15" r="16" /></g>;
    case 'device':
      return <g><rect className="body" x="-20" y="-35" width="40" height="70" rx="8" /><path className="line" d="M-20-22h40M-20 21h40M-5 28h10" /></g>;
    case 'app':
      return <g><rect className="body" x="-31" y="-31" width="62" height="62" rx="18" /><path className="line" d="M-14 12a14 14 0 0 1 28 0M-22 12h44M0-17v7M-15-10l4 5M15-10l-4 5" /></g>;
    case 'website':
      return <g><rect className="body" x="-37" y="-29" width="74" height="58" rx="4" /><path className="line" d="M-37-15h74M-29-22h5M-19-22h5M-27-4h24M-27 6h24M-27 16h16M8-4h19v20H8z" /></g>;
    case 'server':
      return <g><path className="body" d="M-32-32h64v18h-64zM-32-9h64V9h-64zM-32 14h64v18h-64z" /><path className="line" d="M-23-23h20M-23 0h20M-23 23h20M20-23h4M20 0h4M20 23h4" /></g>;
    case 'cloud':
      return <g><path className="body" d="M-24 23a16 16 0 0 1-3-32 23 23 0 0 1 43-6 19 19 0 0 1 8 38z" /><path className="line" d="M-13 5h26M-13 13h26" /></g>;
    case 'thirdparty':
      return <g><path className="body" d="M0-37 33-18v36L0 37-33 18v-36z" /><path className="line" d="M0-9V-24M8 5l13 8M-8 5l-13 8" /><circle className="line" r="8" /></g>;
  }
}

export const kindLabel = (kind: NodeKind, lang: Lang): string =>
  ({
    person: ['Person', 'İnsan'], device: ['Device', 'Cihaz'], app: ['App', 'Uygulama'], website: ['Website', 'Web sitesi'],
    server: ['Server', 'Sunucu'], cloud: ['Cloud service', 'Bulut hizmeti'], thirdparty: ['Third party', 'Üçüncü taraf'],
  })[kind][lang === 'tr' ? 1 : 0];

const GLYPH_PATHS: Record<Glyph, string> = {
  circle: 'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0z',
  square: 'M-5.3-5.3h10.6v10.6h-10.6z',
  diamond: 'M0-7.6 7.6 0 0 7.6-7.6 0z',
  triangle: 'M0-7 7 5.5H-7z',
  bar: 'M-8-3.2h16v6.4h-16z',
  cross: 'M-2.2-7h4.4v4.8H7v4.4H2.2V7h-4.4V2.2H-7v-4.4h4.8z',
};

/** Shape says which data it is; filled or hollow says whether the receiver can read it. */
export const DataGlyph = ({ glyph, readable = true }: { glyph: Glyph; readable?: boolean }) => (
  <path className={readable ? 'glyph' : 'glyph sealed'} d={GLYPH_PATHS[glyph]} />
);

export const InlineGlyph = (props: { glyph: Glyph; readable?: boolean }) => (
  <svg className="inline-glyph" viewBox="-10 -10 20 20" aria-hidden="true"><DataGlyph {...props} /></svg>
);

/** The mark in the middle of a connection, so its state never depends on colour alone. */
export function StatusMark({ status }: { status: EdgeStatus }) {
  const d = {
    encrypted: 'M-6-3.5h12M-6 3.5h12',
    plain: 'M0-6v7M0 5v.6',
    unknown: 'M-3.6-2.8c0-4.6 7.4-4.4 7.2 0C3.5 0 0 0 0 2.6M0 5.6v.6',
    local: 'M-5 5v-6l5-4.5L5-1v6z',
    closed: 'M-4.5-4.5l9 9M4.5-4.5l-9 9',
  }[status];
  return <g className={`mark ${status}`}><circle r="11" /><path d={d} /></g>;
}

export const InlineStatus = ({ status }: { status: EdgeStatus }) => (
  <svg className="inline-status" viewBox="-12 -12 24 24" aria-hidden="true"><StatusMark status={status} /></svg>
);
