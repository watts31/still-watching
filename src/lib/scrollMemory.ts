/**
 * Going back puts you where you were: how far down the page, and how far along each sideways row
 * (More Like This, Top Picks, …). Remembered per history entry, for this visit only.
 */

interface Spot {
  y: number;
  /** Sideways rows' scroll positions, by row. */
  x: Record<string, number>;
}

const spots = new Map<number, Spot>();
let counter = 0;
/** True while the app itself is moving to a new screen (vs. the back/forward buttons). */
let pushing = false;
let lastWasBack = false;

/** Each history entry gets a number so we can tell them apart (hash entries don't have one). */
function entryId(): number {
  const s = window.history.state as { swEntry?: number } | null;
  if (s?.swEntry) return s.swEntry;
  const id = Date.now() * 10 + (++counter % 10);
  try {
    window.history.replaceState({ ...(s ?? {}), swEntry: id }, '');
  } catch {
    /* ignore */
  }
  return id;
}

const spot = (): Spot => {
  const id = entryId();
  let s = spots.get(id);
  if (!s) spots.set(id, (s = { y: 0, x: {} }));
  return s;
};

/** The app's sideways rows. */
const ROWS = '.rail, .related__row, .related__next, .hpicks, .top10__rail, .cover-rail, .friend-rail, .friend-strip, .hub-rail, .me-top, .season-tabs, .genre-chips, .feed-group__posters, .search__chips, .chrono-cards';

/** A row's name: its section's heading (stable across visits), else its position on the page. */
function rowKey(el: Element): string {
  const section = el.closest('section, [data-row]');
  const head = section?.querySelector('h2, h3, [data-row-title]')?.textContent?.trim();
  const rows = Array.from(document.querySelectorAll(ROWS));
  return head ? `${head}#${rows.filter((r) => r.closest('section, [data-row]') === section).indexOf(el)}` : `#${rows.indexOf(el)}`;
}


export function startScrollMemory() {
  entryId();
  window.addEventListener('scroll', () => (spot().y = window.scrollY), { passive: true });
  // Scroll events don't bubble, but they can be caught on the way down.
  document.addEventListener(
    'scroll',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !el.matches(ROWS)) return;
      spot().x[rowKey(el)] = el.scrollLeft;
    },
    { capture: true, passive: true },
  );
  window.addEventListener('hashchange', () => {
    lastWasBack = !pushing;
    pushing = false;
    entryId();
  });
}

/** Call right before the app changes screens itself. */
export function markPush() {
  pushing = true;
}

/** Did we just arrive here with Back (or Forward)? */
export const arrivedByBack = () => lastWasBack;

/** Where you were on this screen last time, if you came back to it. */
export const savedSpot = () => spots.get(entryId());

/** Put sideways rows back. Rows can still be loading, so keep trying for a moment. */
export function restoreRows(x: Record<string, number>) {
  const want = Object.entries(x).filter(([, left]) => left > 0);
  if (!want.length) return;
  const start = performance.now();
  const done = new Set<string>();
  const step = () => {
    for (const el of Array.from(document.querySelectorAll(ROWS))) {
      const k = rowKey(el);
      const left = x[k];
      if (!left || done.has(k)) continue;
      (el as HTMLElement).scrollLeft = left;
      if (Math.abs((el as HTMLElement).scrollLeft - left) < 2) done.add(k);
    }
    if (done.size < want.length && performance.now() - start < 2000) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
