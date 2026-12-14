/**
 * Importing your history from other apps (Letterboxd, IMDb): read their export files on the phone,
 * match every row to a title on TMDB, and hand back what to add. Nothing is uploaded anywhere.
 */
import { findByImdb, findMovie, type ImportMatch } from './tmdb';

export type Source = 'letterboxd' | 'imdb';

/** One thing from the export, before matching. */
export interface ImportRow {
  source: Source;
  name: string;
  year?: number;
  imdbId?: string;
  /** 0.5–5 stars. */
  stars?: number;
  /** When you watched it (YYYY-MM-DD). */
  watchedOn?: string;
  /** When you rated it (YYYY-MM-DD). */
  ratedOn?: string;
  watched: boolean;
  watchlist: boolean;
  rewatch?: boolean;
}

/** A matched row, ready to import. */
export interface Matched extends ImportRow {
  match: ImportMatch | null;
}

/* ---------- Files ---------- */

/** Parse CSV text (quoted fields, commas and line breaks inside quotes, any line endings). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const t = text.replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

/** The files inside a ZIP (Letterboxd exports one), as name → text. Uses the browser's own unzip. */
export async function readZip(buf: ArrayBuffer): Promise<Map<string, string>> {
  const v = new DataView(buf);
  const out = new Map<string, string>();
  // Find the end-of-central-directory record.
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) {
    eocd = i;
    break;
  }
  if (eocd < 0) throw new Error('That doesn’t look like a ZIP file.');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!name.toLowerCase().endsWith('.csv')) continue;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = new Uint8Array(buf, start, size);
    if (method === 0) out.set(name, dec.decode(data));
    else if (method === 8) {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      out.set(name, await new Response(stream).text());
    }
  }
  return out;
}

const num = (s?: string) => {
  const n = parseFloat(s ?? '');
  return Number.isFinite(n) ? n : undefined;
};
const pick = (r: Record<string, string>, ...keys: string[]) => keys.map((k) => r[k]).find((x) => x !== undefined && x !== '');
const isoDay = (s?: string) => {
  if (!s) return undefined;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
};

/** Turn a set of export files into rows, merging what each file says about the same title. */
export function rowsFromFiles(files: Map<string, string>): { rows: ImportRow[]; source: Source | null } {
  const byKey = new Map<string, ImportRow>();
  let source: Source | null = null;
  const upsert = (key: string, base: ImportRow, patch: Partial<ImportRow>) => {
    const cur = byKey.get(key) ?? base;
    byKey.set(key, {
      ...cur,
      ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)),
      watched: cur.watched || Boolean(patch.watched),
      watchlist: (cur.watchlist || Boolean(patch.watchlist)) && !(cur.watched || patch.watched),
    });
  };
  for (const [path, text] of files) {
    const file = path.split('/').pop()!.toLowerCase();
    // Letterboxd's deleted/ and lists/ folders aren't your history.
    if (/(^|\/)(deleted|lists|likes|orphaned)\//i.test(path)) continue;
    const rows = parseCsv(text);
    if (!rows.length) continue;
    const cols = Object.keys(rows[0]);
    if (cols.includes('const')) {
      // IMDb: ratings or watchlist/list export.
      source = 'imdb';
      const isRatings = cols.includes('your rating');
      for (const r of rows) {
        const id = r['const'];
        if (!/^tt\d+$/.test(id)) continue;
        const rating = num(r['your rating']);
        upsert(
          id,
          { source: 'imdb', name: pick(r, 'title', 'original title') ?? id, imdbId: id, year: num(r['year']), watched: false, watchlist: false },
          isRatings && rating
            ? { stars: Math.max(0.5, Math.round(rating) / 2), ratedOn: isoDay(pick(r, 'date rated', 'date added')), watched: true }
            : { watchlist: true },
        );
      }
    } else if (cols.includes('letterboxd uri') || cols.includes('name')) {
      source = 'letterboxd';
      for (const r of rows) {
        const name = r['name'];
        if (!name) continue;
        const year = num(r['year']);
        const key = `${name.toLowerCase()}|${year ?? ''}`;
        const base: ImportRow = { source: 'letterboxd', name, year, watched: false, watchlist: false };
        const stars = num(r['rating']);
        if (file.startsWith('watchlist')) upsert(key, base, { watchlist: true });
        else if (file.startsWith('diary'))
          upsert(key, base, { watched: true, stars, watchedOn: isoDay(pick(r, 'watched date', 'date')), rewatch: /yes|true/i.test(r['rewatch'] ?? '') || undefined });
        else if (file.startsWith('ratings')) upsert(key, base, { watched: true, stars, ratedOn: isoDay(r['date']) });
        else if (file.startsWith('watched')) upsert(key, base, { watched: true });
        else if (file.startsWith('reviews')) upsert(key, base, { watched: true, stars, watchedOn: isoDay(pick(r, 'watched date', 'date')) });
      }
    }
  }
  return { rows: [...byKey.values()], source };
}

/* ---------- Matching ---------- */

/** Match rows to TMDB titles, a few at a time, reporting progress. */
export async function matchRows(rows: ImportRow[], onProgress: (done: number) => void, signal?: AbortSignal): Promise<Matched[]> {
  const out: Matched[] = new Array(rows.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < rows.length && !signal?.aborted) {
      const i = next++;
      const r = rows[i];
      let match: ImportMatch | null = null;
      for (let attempt = 0; attempt < 3 && !match; attempt++) {
        try {
          match = r.imdbId ? await findByImdb(r.imdbId) : await findMovie(r.name, r.year);
          break;
        } catch {
          await new Promise((res) => setTimeout(res, 800 * (attempt + 1))); // busy: wait and retry
        }
      }
      out[i] = { ...r, match };
      onProgress(++done);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out.filter(Boolean);
}
