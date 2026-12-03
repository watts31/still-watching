import type { ReactNode } from 'react';
import type { BadgeGlyph } from '../lib/badges';

/** Simple line glyphs on a 24px grid. */
const glyphs: Record<BadgeGlyph, ReactNode> = {
  play: <path d="M9 6.5v11l9-5.5z" />,
  stack: <path d="M5 8h14M5 12h14M5 16h14" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 8.5V12l2.5 2" />
    </>
  ),
  flag: <path d="M7 20V5m0 1h10l-2 3.5 2 3.5H7" />,
  trophy: <path d="M8 5h8v4a4 4 0 0 1-8 0zM8 7H5.5a2.5 2.5 0 0 0 2.6 3M16 7h2.5a2.5 2.5 0 0 1-2.6 3M12 13v3m-3 3h6m-5-3h4" />,
  film: (
    <>
      <rect x="5" y="5" width="14" height="14" rx="2" />
      <path d="M9 5v14M15 5v14M5 9.5h4M5 14.5h4M15 9.5h4M15 14.5h4" />
    </>
  ),
  reel: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="1.2" />
      <circle cx="12" cy="8.3" r="1.4" />
      <circle cx="12" cy="15.7" r="1.4" />
      <circle cx="8.3" cy="12" r="1.4" />
      <circle cx="15.7" cy="12" r="1.4" />
    </>
  ),
  star: <path d="m12 5 2.1 4.4 4.9.6-3.6 3.3.9 4.8L12 15.8l-4.3 2.3.9-4.8L5 10l4.9-.6z" />,
  quote: <path d="M6 7h12v8h-6l-4 3v-3H6z" />,
  list: <path d="M9 7h9M9 12h9M9 17h9M5.5 7h.01M5.5 12h.01M5.5 17h.01" />,
  crown: <path d="M5 17h14M5.5 14 4.5 7l4.5 3.5L12 5l3 5.5L19.5 7l-1 7z" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="m14.8 9.2-1.6 4-4 1.6 1.6-4z" />
    </>
  ),
  door: <path d="M7 19V5h8v14M7 19h11M12.5 12h.01M15 5l3 1.5V19" />,
};

/** A badge medallion. Locked badges are dim with a progress ring. */
export function BadgeMedal({ glyph, earned, progress = 0, size = 64 }: { glyph: BadgeGlyph; earned: boolean; progress?: number; size?: number }) {
  const r = 29;
  const c = 2 * Math.PI * r;
  return (
    <svg className={`medal${earned ? ' is-earned' : ''}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} className="medal__track" />
      {!earned && progress > 0 && (
        <circle cx="32" cy="32" r={r} className="medal__progress" strokeDasharray={`${c * progress} ${c}`} transform="rotate(-90 32 32)" />
      )}
      <circle cx="32" cy="32" r="24" className="medal__face" />
      <g transform="translate(17 17) scale(1.25)" className="medal__glyph">
        {glyphs[glyph]}
      </g>
    </svg>
  );
}
