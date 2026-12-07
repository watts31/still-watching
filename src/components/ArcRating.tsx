import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { fmtStars, wordFor } from '../lib/rating';

interface ArcRatingProps {
  /** Your saved rating in stars (0.5–5), or undefined if not rated yet. */
  value?: number;
  /** Called when you lock a rating in. */
  onCommit: (stars: number) => void;
  label: string;
  /** Called whenever the previewed score changes (before locking). */
  onPreview?: (stars: number) => void;
  /** Extra drawing on top of the arc, in the arc's own coordinates (used by the tutorial). */
  overlay?: ReactNode;
}

// Geometry: a dome, center (150, 185), radius 125, with the score in the middle.
// The box starts 50 units above the dome so the drag bubble has room at the top.
export const CX = 150;
export const CY = 185;
export const R = 125;
export const NUM_Y = 145; // middle of the big number
const BUBBLE_LIFT = 60; // how far above your fingertip the drag bubble floats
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
 * The Arc. Swipe along the curve to preview (snaps to half-stars, instant updates, pop + tick per step).
 * Tap the number to lock it in: a check pulses, then a closed lock sits by the number.
 * Tap the number again to unlock and change it. No words, no buttons.
 */
export function ArcRating({ value, onCommit, label, onPreview, overlay }: ArcRatingProps) {
  const svg = useRef<SVGSVGElement>(null);
  const numRef = useRef<SVGTextElement>(null);
  const [numWidth, setNumWidth] = useState(0);
  const [live, setLive] = useState<number | undefined>(value);
  const [locked, setLocked] = useState(value !== undefined);
  const [popKey, setPopKey] = useState(0);
  const [justSaved, setJustSaved] = useState(0);
  const dragging = useRef(false);
  // Recent values while dragging, so lifting your finger (which rolls the contact point) can't nudge the score.
  const trail = useRef<{ t: number; v: number }[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // The saved rating changed from outside (e.g. removed): start over from it.
  useEffect(() => {
    setLive(value);
    setLocked(value !== undefined);
  }, [value]);


  // Tell the parent about previews after render (not during it).
  useEffect(() => {
    if (live !== undefined && live !== value) onPreview?.(live);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps

  const preview = (v: number) => {
    setLive((prev) => {
      if (prev === v) return prev;
      // A tick on every half star; finer steps just update the number (no buzz storm).
      if (prev === undefined || Math.floor(prev * 2) !== Math.floor(v * 2)) {
        buzz();
        setPopKey((k) => k + 1);
      }
      return v;
    });
  };

  // Locking always works once there's a score, even if you unlocked and kept the same one.
  const lockIn = () => {
    if (locked || live === undefined) return;
    buzz();
    setLocked(true);
    setJustSaved((k) => k + 1);
    onCommit(live);
  };

  const unlock = () => {
    buzz();
    setLocked(false);
    setJustSaved(0);
  };

  const toSvg = (e: PointerEvent<SVGSVGElement>) => {
    const ctm = svg.current?.getScreenCTM();
    return ctm ? new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse()) : null;
  };
  const valueAt = (x: number, y: number) => {
    let a = Math.atan2(CY - y, x - CX);
    if (a < 0) a = x < CX ? Math.PI : 0; // below the arc: the nearer end
    return clamp(Math.round((1 - a / Math.PI) * 50) / 10); // tenths of a star
  };

  useLayoutEffect(() => {
    const measure = () => setNumWidth(numRef.current?.getBBox().width ?? 0);
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
  }, [live]);

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    const p = toSvg(e);
    if (!p) return;
    if (onNumber(p.x, p.y) && live !== undefined) return locked ? unlock() : lockIn();
    if (locked || !onCurve(p.x, p.y)) return; // only an unlocked swipe on the curve changes it
    dragging.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    const v0 = valueAt(p.x, p.y);
    trail.current = [{ t: performance.now(), v: v0 }];
    preview(v0);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging.current) return;
    const p = toSvg(e);
    if (!p) return;
    const v1 = valueAt(p.x, p.y);
    const now = performance.now();
    trail.current = [...trail.current.filter((x) => now - x.t < 400), { t: now, v: v1 }];
    preview(v1);
  };
  const onUp = () => {
    if (dragging.current) {
      // Settle on where your finger rested just before lifting (~120ms ago), not the lift itself.
      const now = performance.now();
      const steady = [...trail.current].reverse().find((x) => now - x.t >= 120);
      const last = trail.current[trail.current.length - 1];
      // Only undo a small wobble; a real flick-and-release keeps where you ended.
      if (steady && last && Math.abs(steady.v - last.v) <= 0.3) preview(steady.v);
    }
    trail.current = [];
    dragging.current = false;
    setIsDragging(false);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'Enter') return locked ? unlock() : lockIn();
    if (locked) return;
    const step = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -0.1 : 0;
    if (!step) return;
    e.preventDefault();
    preview(clamp(Math.round(((live ?? 0) + step) * 10) / 10));
  };

  const v = live;
  const rated = v !== undefined;
  const [tx, ty] = pointAt((v ?? 0) / 5);
  // Lock sits just right of the number, measured from the number as drawn.
  const lockX = 150 + numWidth / 2 + 16;
  const showLock = rated; // open while you can change it, closed once locked

  return (
    <div className="arc">
      <svg
        ref={svg}
        className={`arc__svg${locked ? ' is-locked' : ''}`}
        viewBox="0 -50 300 265"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0.5}
        aria-valuemax={5}
        aria-valuenow={v ?? 0}
        aria-valuetext={rated ? `${fmtStars(v)} stars, ${wordFor(v)}${locked ? ', locked. Press Enter to change' : ', press Enter to lock in'}` : 'Not rated'}
        aria-disabled={locked}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        <path className="arc__track" d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`} />
        {rated && <path className="arc__fill" d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${tx.toFixed(1)} ${ty.toFixed(1)}`} />}
        {[0, 1, 2, 3, 4].map((i) => {
          const [sx, sy] = pointAt((i + 0.5) / 5, R - 36);
          const fill = Math.min(1, Math.max(0, (v ?? 0) - i));
          return (
            <g key={i} transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)}) scale(1.15)`}>
              <clipPath id={`arc-star-${i}`}>
                <rect x="-10" y="-11" width={(20 * fill).toFixed(1)} height="22" />
              </clipPath>
              <path d={STAR} className="arc__star-outline" />
              <path d={STAR} className="arc__star-fill" clipPath={`url(#arc-star-${i})`} />
            </g>
          );
        })}
        <circle className={`arc__thumb${rated ? '' : ' is-idle'}`} cx={rated ? tx : CX - R} cy={rated ? ty : CY} r="15" />
        <g key={`n${popKey}`} className={popKey ? 'arc__center is-pop' : 'arc__center'}>
          <text ref={numRef} className={`arc__num${justSaved ? ' is-hidden-briefly' : ''}`} key={`t${justSaved}`} x="150" y="160" textAnchor="middle">
            {rated ? fmtStars(v) : '–'}
          </text>
        </g>
        {justSaved > 0 && (
          <g key={`ok${justSaved}`} className="arc__ok" aria-hidden="true">
            <circle cx="150" cy={NUM_Y - 5} r="34" />
            <path d={`M134 ${NUM_Y - 5} l11 11 21-22`} />
          </g>
        )}
        {showLock && (
          <g transform={`translate(${lockX.toFixed(1)} ${NUM_Y + 1})`} aria-hidden="true">
            <g key={locked ? `closed${justSaved}` : 'open'} className={`arc__lock-icon${locked ? ' is-closed' : ' is-open'}`}>
              <rect x="-8" y="-1" width="16" height="12" rx="2.5" />
              <path d={locked ? 'M-4.5 -1 v-4 a4.5 4.5 0 0 1 9 0 v4' : 'M-4.5 -1 v-4 a4.5 4.5 0 0 1 9 0 v-1'} />
            </g>
          </g>
        )}
        <text className="arc__word" x="150" y="188" textAnchor="middle">
          {rated ? wordFor(v) : ''}
        </text>
        {isDragging && rated && (
          <g className="arc__bubble" transform={`translate(${tx.toFixed(1)} ${(ty - BUBBLE_LIFT).toFixed(1)})`} aria-hidden="true">
            <rect x="-30" y="-19" width="60" height="38" rx="19" />
            <path d="M-7 18 L0 26 L7 18 Z" />
            <text x="0" y="8" textAnchor="middle">
              {fmtStars(v)}
            </text>
          </g>
        )}
        {overlay}
      </svg>

    </div>
  );
}
