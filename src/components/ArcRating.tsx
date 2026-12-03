import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fmtStars, ratingWord } from '../lib/rating';
import { Icon } from './Icon';

interface ArcRatingProps {
  /** Your saved rating in stars (0.5–5), or undefined if not rated yet. */
  value?: number;
  /** Called when you lock a rating in. */
  onCommit: (stars: number) => void;
  label: string;
  /** Shown under the arc at 5 stars. */
  fiveStarHint?: string;
}

// Geometry: a half circle, center (150, 185), radius 125, drawn in a 300×215 box.
const CX = 150;
const CY = 185;
const R = 125;
const NUM_Y = 145;
const STAR = 'M0,-10 L2.9,-4 9.5,-3.1 4.7,1.5 5.9,8.1 0,5 -5.9,8.1 -4.7,1.5 -9.5,-3.1 -2.9,-4 Z';

const pointAt = (t: number, r = R): [number, number] => {
  const a = Math.PI - t * Math.PI;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};
const clamp = (v: number) => Math.min(5, Math.max(0.5, v));
/** Only touches that start on (or near) the curve move the rating. */
const onCurve = (x: number, y: number) => {
  const d = Math.hypot(x - CX, y - CY);
  return d > R - 34 && d < R + 30 && y < CY + 22;
};
const onNumber = (x: number, y: number) => Math.hypot(x - CX, y - NUM_Y) < 42;

function buzz() {
  try {
    navigator.vibrate?.(6);
  } catch {
    /* not supported (e.g. iPhone): the visual pop still confirms the step */
  }
}

/**
 * The Arc. Drag along the curve to preview (snaps to half-stars, instant updates, pop + tick per step).
 * Nothing saves until you tap "Lock it in" or the big number. Once saved it locks, so a stray swipe
 * can't change it; tap Change to adjust.
 */
export function ArcRating({ value, onCommit, label, fiveStarHint = 'Top 10 material?' }: ArcRatingProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<number | undefined>(value);
  const [locked, setLocked] = useState(value !== undefined);
  const [popKey, setPopKey] = useState(0);
  const [justSaved, setJustSaved] = useState(0);
  const [note, setNote] = useState('');
  const dragging = useRef(false);

  // The saved rating changed from outside (e.g. removed): start over from it.
  useEffect(() => {
    setLive(value);
    setLocked(value !== undefined);
  }, [value]);

  const dirty = live !== undefined && live !== value;

  const preview = (v: number) => {
    setLive((prev) => {
      if (prev === v) return prev;
      buzz();
      setPopKey((k) => k + 1);
      return v;
    });
  };

  const lockIn = () => {
    if (locked || live === undefined || !dirty) return;
    buzz();
    setLocked(true);
    setJustSaved((k) => k + 1);
    setNote('');
    onCommit(live);
  };

  const toSvg = (e: PointerEvent<SVGSVGElement>) => {
    const ctm = svg.current?.getScreenCTM();
    return ctm ? new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse()) : null;
  };
  const valueAt = (x: number, y: number) => {
    let a = Math.atan2(CY - y, x - CX);
    if (a < 0) a = x < CX ? Math.PI : 0; // below the arc: the nearer end
    return clamp(Math.round((1 - a / Math.PI) * 10) / 2);
  };

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    const p = toSvg(e);
    if (!p) return;
    if (!locked && dirty && onNumber(p.x, p.y)) return lockIn();
    if (locked) return setNote('Locked · tap Change to adjust');
    if (!onCurve(p.x, p.y)) return; // a swipe elsewhere never changes your rating
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    preview(valueAt(p.x, p.y));
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    const p = toSvg(e);
    if (p) preview(valueAt(p.x, p.y));
  };
  const onUp = () => {
    dragging.current = false;
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'Enter') return lockIn();
    if (locked) return;
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.5 : 0;
    if (!step) return;
    e.preventDefault();
    preview(clamp((live ?? 0) + step));
  };

  const v = live;
  const rated = v !== undefined;
  const [tx, ty] = pointAt((v ?? 0) / 5);
  const hint = note || (v === 5 && !locked ? fiveStarHint : locked && value !== undefined && justSaved ? `Saved · ★ ${fmtStars(value)}` : ' ');

  return (
    <div className="arc">
      <svg
        ref={svg}
        className={`arc__svg${locked ? ' is-locked' : ''}`}
        viewBox="0 0 300 215"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0.5}
        aria-valuemax={5}
        aria-valuenow={v ?? 0}
        aria-valuetext={rated ? `${fmtStars(v)} stars, ${ratingWord[v]}${locked ? ', saved' : ', press Enter to save'}` : 'Not rated'}
        aria-disabled={locked}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        <path className="arc__track" d={`M 25 ${CY} A ${R} ${R} 0 0 1 275 ${CY}`} />
        {rated && <path className="arc__fill" d={`M 25 ${CY} A ${R} ${R} 0 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)}`} />}
        {[0, 1, 2, 3, 4].map((i) => {
          const [sx, sy] = pointAt((i + 0.5) / 5, R - 36);
          const fill = Math.min(1, Math.max(0, (v ?? 0) - i));
          return (
            <g key={i} transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(1.15)`}>
              <clipPath id={`arc-star-${i}`}>
                <rect x="-10" y="-11" width={fill >= 1 ? 20 : fill > 0 ? 10 : 0} height="22" />
              </clipPath>
              <path d={STAR} className="arc__star-outline" />
              <path d={STAR} className="arc__star-fill" clipPath={`url(#arc-star-${i})`} />
            </g>
          );
        })}
        <circle className={`arc__thumb${rated ? '' : ' is-idle'}`} cx={rated ? tx : 25} cy={rated ? ty : CY} r="15" />
        <g key={`n${popKey}`} className={popKey ? 'arc__center is-pop' : 'arc__center'}>
          <text className={`arc__num${justSaved ? ' is-hidden-briefly' : ''}`} key={`t${justSaved}`} x="150" y="160" textAnchor="middle">
            {rated ? fmtStars(v) : '–'}
          </text>
        </g>
        {justSaved > 0 && (
          <g key={`ok${justSaved}`} className="arc__ok" aria-hidden="true">
            <circle cx="150" cy="140" r="34" />
            <path d="M134 140 l11 11 21-22" />
          </g>
        )}
        <text className="arc__word" x="150" y="188" textAnchor="middle">
          {rated ? ratingWord[v] : 'Slide to rate'}
        </text>
      </svg>

      <div className="arc__controls">
        {locked ? (
          <button
            type="button"
            className="arc__change"
            onClick={() => {
              setLocked(false);
              setNote('');
              setJustSaved(0);
            }}
          >
            <Icon name="lock" size={14} strokeWidth={2.2} />
            Change
          </button>
        ) : (
          <button type="button" className="btn btn--primary arc__lock" disabled={!dirty} onClick={lockIn}>
            <Icon name="check" size={18} strokeWidth={2.4} />
            Lock it in
          </button>
        )}
        <p className="arc__hint t-caption" aria-live="polite">
          {hint}
        </p>
      </div>
    </div>
  );
}
