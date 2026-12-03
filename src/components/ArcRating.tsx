import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fmtStars, ratingWord } from '../lib/rating';

interface ArcRatingProps {
  /** Stars, 0.5–5, or undefined if not rated yet. */
  value?: number;
  /** Called when you let go (or press an arrow key): the rating to save. */
  onCommit: (stars: number) => void;
  label: string;
  /** Shown under the arc at 5 stars. */
  fiveStarHint?: string;
}

// Geometry: a half circle, center (150, 185), radius 125, drawn in a 300×215 box.
const CX = 150;
const CY = 185;
const R = 125;
const STAR = 'M0,-10 L2.9,-4 9.5,-3.1 4.7,1.5 5.9,8.1 0,5 -5.9,8.1 -4.7,1.5 -9.5,-3.1 -2.9,-4 Z';

const pointAt = (t: number, r = R): [number, number] => {
  const a = Math.PI - t * Math.PI;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
};

const clamp = (v: number) => Math.min(5, Math.max(0.5, v));

function buzz() {
  try {
    navigator.vibrate?.(6);
  } catch {
    /* not supported (e.g. iPhone): the visual pop still confirms the step */
  }
}

/**
 * The Arc: slide your thumb along a curve of five stars. Snaps to half-stars,
 * updates on every finger move (no lag), pops and ticks on each step, saves when you let go.
 */
export function ArcRating({ value, onCommit, label, fiveStarHint = 'Top 10 material?' }: ArcRatingProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [live, setLive] = useState<number | undefined>(value);
  const [popKey, setPopKey] = useState(0);
  const dragging = useRef(false);

  useEffect(() => {
    if (!dragging.current) setLive(value);
  }, [value]);

  const set = (v: number) => {
    setLive((prev) => {
      if (prev === v) return prev;
      buzz();
      setPopKey((k) => k + 1);
      return v;
    });
  };

  const fromPointer = (e: PointerEvent<SVGSVGElement>) => {
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return undefined;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    let a = Math.atan2(CY - p.y, p.x - CX);
    if (a < 0) a = p.x < CX ? Math.PI : 0; // below the arc: snap to the nearer end
    return clamp(Math.round((1 - a / Math.PI) * 10) / 2);
  };

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    const v = fromPointer(e);
    if (v !== undefined) set(v);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    const v = fromPointer(e);
    if (v !== undefined) set(v);
  };
  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    const v = fromPointer(e) ?? live;
    if (v !== undefined) {
      set(v);
      onCommit(v);
    }
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.5 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.5 : 0;
    if (!step) return;
    e.preventDefault();
    const v = clamp((live ?? 0) + step);
    set(v);
    onCommit(v);
  };

  const v = live;
  const t = (v ?? 0) / 5;
  const [tx, ty] = pointAt(t);
  const rated = v !== undefined;

  return (
    <div className="arc">
      <svg
        ref={svg}
        className="arc__svg"
        viewBox="0 0 300 215"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0.5}
        aria-valuemax={5}
        aria-valuenow={v ?? 0}
        aria-valuetext={rated ? `${fmtStars(v)} stars, ${ratingWord[v]}` : 'Not rated'}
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
        <g key={popKey} className={popKey ? 'arc__center is-pop' : 'arc__center'}>
          <text className="arc__num" x="150" y="160" textAnchor="middle">
            {rated ? fmtStars(v) : '–'}
          </text>
        </g>
        <text className="arc__word" x="150" y="188" textAnchor="middle">
          {rated ? ratingWord[v] : 'Slide to rate'}
        </text>
      </svg>
      <p className="arc__hint t-caption" aria-live="polite">
        {v === 5 ? fiveStarHint : ' '}
      </p>
    </div>
  );
}
