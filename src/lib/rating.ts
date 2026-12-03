/**
 * Ratings are stored as whole numbers 1–10 (so 4½ stars = 9) and shown as 5 stars with halves.
 * Keeping the stored scale means ratings never need converting if the display changes again.
 */
export const toStars = (stored: number) => stored / 2;
export const toStored = (stars: number) => Math.round(stars * 2);

/** 4.5 → "4.5", 0.5 → "0.5", 3 → "3" */
export const fmtStars = (stars: number) => (stars % 1 ? stars.toFixed(1) : String(stars));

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
