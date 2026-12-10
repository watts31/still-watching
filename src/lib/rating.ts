/**
 * Ratings are stored on a 1–10 scale (stars × 2), now in steps of 0.2 so you can give 4.2 stars (8.4).
 * Older whole-number ratings (4½ stars = 9) still read exactly the same, so nothing needs converting.
 */
export const toStars = (stored: number) => Math.round(stored * 5) / 10;
export const toStored = (stars: number) => Math.round(stars * 10) / 5;
/** Keep a stored rating on the 0.2–10 scale (0.1–5 stars), in 0.2 steps (one decimal in stars). */
export const cleanStored = (stored: number) => Math.min(10, Math.max(0.2, Math.round(stored * 5) / 5));

/** Always one decimal: 4.2 → "4.2", 4 → "4.0", 0.5 → "0.5" */
export const fmtStars = (stars: number) => (Math.round(stars * 10) / 10).toFixed(1);

/** The word for any score: 4.2 uses 4's word, 4.7 uses 4.5's. */
export const wordFor = (stars: number) => ratingWord[Math.max(0.5, Math.floor(stars * 2 + 1e-9) / 2)] ?? '';

export const ratingWord: Record<number, string> = {
  0.5: 'Nope',
  1: 'Rough',
  1.5: 'Weak',
  2: 'Meh',
  2.5: 'Mixed',
  3: 'Solid',
  3.5: 'Good',
  4: 'Really good',
  4.5: 'So good',
  5: 'All-time',
};

/** TMDB's 0–10 average as a 5-star score with one decimal: 8.4 → "4.2" */
export const fmtPublic = (vote: number) => (vote / 2).toFixed(1);
