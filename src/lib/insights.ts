/**
 * Insights (Premium): the deep version of your stats. Pure math over your library, the diary
 * (when you watched) and title details. Every section reports whether it has enough data to show.
 */
import { MOVIE_KEY, episodeKey, type Show } from '../data/types';
import type { LibraryApi } from '../state/library';
import { toStars } from './rating';
import { shortGenre } from './stats';
import { statusOf } from './status';

const DAY = 864e5;
const DEFAULT_EP_MIN = 45;
const DEFAULT_MOVIE_MIN = 115;

/** Local "YYYY-MM-DD" for a time. */
export const dayKey = (t: number | Date) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export interface Insights {
  totals: {
    minutes: number;
    tvMinutes: number;
    movieMinutes: number;
    episodes: number;
    movies: number;
    showsStarted: number;
    showsFinished: number;
    dropped: number;
    avgEpisodeMin: number;
  };
  rhythm: {
    dated: number;
    since?: string;
    /** 12 weeks of days, oldest first, Sunday-aligned. */
    heat: { day: string; minutes: number; future: boolean }[];
    weekdays: number[]; // minutes, Sun..Sat
    dayParts: { label: string; minutes: number }[];
    streak: number;
    longestStreak: number;
    thisWeek: number;
    lastWeek: number;
    last30: number;
    binge?: { id: string; count: number; day: string };
    busiestDay?: { day: string; minutes: number };
  };
  taste: {
    genres: { name: string; minutes: number; titles: number; avg?: number }[];
    favoriteGenre?: { name: string; avg: number };
    decades: { decade: number; titles: number }[];
  };
  critic: {
    rated: number;
    avg?: number;
    /** Half-star buckets 0.5..5 (10). */
    spread: number[];
    /** Your stars minus everyone's (as stars), averaged. */
    vsCrowd?: number;
    compared: number;
    lovedMore: { id: string; mine: number; crowd: number }[];
    likedLess: { id: string; mine: number; crowd: number }[];
    episodeRatings: number;
  };
  people: {
    actors: { id: number; name: string; titles: number; avg?: number }[];
    directors: { id: number; name: string; titles: number; avg?: number }[];
  };
  shows: {
    topEpisodes: { id: string; ep: string; rating: number; title: string }[];
    bestByEpisodes?: { id: string; avg: number; count: number };
    longestFinished?: { id: string; episodes: number };
  };
}

export function computeInsights(lib: LibraryApi, get: (id: string) => Show | undefined, now = Date.now()): Insights {
  // ---- What you've watched, and how long each watch was.
  const minutesOf = new Map<string, number>(); // "id|key" → minutes
  let tvMinutes = 0;
  let movieMinutes = 0;
  let episodes = 0;
  let movies = 0;
  let showsStarted = 0;
  let showsFinished = 0;
  let longestFinished: Insights['shows']['longestFinished'];
  const watchedTitles: string[] = [];
  const genreMin = new Map<string, { minutes: number; titles: number }>();
  const decades = new Map<number, number>();

  for (const [id, keys] of Object.entries(lib.watched)) {
    if (!keys.length) continue;
    const t = get(id);
    let mins = 0;
    if (id.startsWith('movie-')) {
      if (!keys.includes(MOVIE_KEY)) continue;
      movies++;
      mins = t?.runtimeMin || DEFAULT_MOVIE_MIN;
      movieMinutes += mins;
      minutesOf.set(`${id}|${MOVIE_KEY}`, mins);
    } else {
      showsStarted++;
      episodes += keys.length;
      const byKey = new Map((t?.episodes ?? []).map((e) => [episodeKey(e), e.runtimeMin || DEFAULT_EP_MIN]));
      for (const k of keys) {
        const m = byKey.get(k) ?? DEFAULT_EP_MIN;
        mins += m;
        minutesOf.set(`${id}|${k}`, m);
      }
      tvMinutes += mins;
      if (t?.loaded && statusOf(t, new Set(keys), lib.isDropped(id), 'tv') === 'finished') {
        showsFinished++;
        if (!longestFinished || keys.length > longestFinished.episodes) longestFinished = { id, episodes: keys.length };
      }
    }
    watchedTitles.push(id);
    for (const g of new Set((t?.genres ?? []).map(shortGenre))) {
      const cur = genreMin.get(g) ?? { minutes: 0, titles: 0 };
      genreMin.set(g, { minutes: cur.minutes + mins, titles: cur.titles + 1 });
    }
    if (t?.year) decades.set(Math.floor(t.year / 10) * 10, (decades.get(Math.floor(t.year / 10) * 10) ?? 0) + 1);
  }

  // ---- Rhythm: only dated watches you still count as watched.
  const live = lib.diary.filter((e) => (e.r ?? 1) > 1 || lib.watched[e.t]?.includes(e.k));
  const perDay = new Map<string, number>();
  const weekdays = Array(7).fill(0) as number[];
  const parts = [0, 0, 0, 0]; // morning, afternoon, evening, late night
  const bingeMap = new Map<string, number>();
  let since: number | undefined;
  for (const e of live) {
    const t = Date.parse(e.at);
    if (Number.isNaN(t)) continue;
    since = since === undefined ? t : Math.min(since, t);
    const m = minutesOf.get(`${e.t}|${e.k}`) ?? (e.k === MOVIE_KEY ? DEFAULT_MOVIE_MIN : DEFAULT_EP_MIN);
    const d = new Date(t);
    const k = dayKey(d);
    perDay.set(k, (perDay.get(k) ?? 0) + m);
    weekdays[d.getDay()] += m;
    const h = d.getHours();
    parts[h >= 5 && h < 12 ? 0 : h >= 12 && h < 17 ? 1 : h >= 17 && h < 22 ? 2 : 3] += m;
    if (e.k !== MOVIE_KEY) bingeMap.set(`${e.t}|${k}`, (bingeMap.get(`${e.t}|${k}`) ?? 0) + 1);
  }
  const today = new Date(now);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - 7 * 11);
  const heat = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const k = dayKey(d);
    return { day: k, minutes: perDay.get(k) ?? 0, future: d.getTime() > now };
  });
  const sumDays = (from: number, to: number) => {
    let n = 0;
    for (let i = from; i < to; i++) n += perDay.get(dayKey(now - i * DAY)) ?? 0;
    return n;
  };
  // Streaks: consecutive days with something watched (today can still be pending).
  let streak = 0;
  for (let i = perDay.has(dayKey(now)) ? 0 : 1; perDay.has(dayKey(now - i * DAY)); i++) streak++;
  let longestStreak = 0;
  const days = [...perDay.keys()].sort();
  for (let i = 0, run = 0; i < days.length; i++) {
    const prev = i && Date.parse(`${days[i]}T12:00`) - Date.parse(`${days[i - 1]}T12:00`) < 1.5 * DAY;
    run = prev ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
  }
  let binge: Insights['rhythm']['binge'];
  for (const [k, count] of bingeMap) if (count >= 2 && (!binge || count > binge.count)) binge = { id: k.split('|')[0], count, day: k.split('|')[1] };
  let busiestDay: Insights['rhythm']['busiestDay'];
  for (const [day, minutes] of perDay) if (!busiestDay || minutes > busiestDay.minutes) busiestDay = { day, minutes };
  const dow = today.getDay();

  // ---- Ratings.
  const rated = Object.entries(lib.ratings);
  const spread = Array(10).fill(0) as number[];
  let sum = 0;
  const gRate = new Map<string, number[]>();
  const diffs: { id: string; mine: number; crowd: number }[] = [];
  for (const [id, r] of rated) {
    const stars = toStars(r);
    sum += stars;
    spread[Math.min(9, Math.max(0, Math.round(stars * 2) - 1))]++;
    const t = get(id);
    for (const g of new Set((t?.genres ?? []).map(shortGenre))) gRate.set(g, [...(gRate.get(g) ?? []), stars]);
    if (t?.rating) diffs.push({ id, mine: stars, crowd: t.rating / 2 });
  }
  const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
  const genres = [...genreMin]
    .map(([name, v]) => ({ name, ...v, avg: (gRate.get(name)?.length ?? 0) >= 3 ? avgOf(gRate.get(name)!) : undefined }))
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 8);
  const favoriteGenre = [...gRate]
    .filter(([, xs]) => xs.length >= 3)
    .map(([name, xs]) => ({ name, avg: avgOf(xs)! }))
    .sort((a, b) => b.avg - a.avg)[0];
  const byDiff = [...diffs].sort((a, b) => b.mine - b.crowd - (a.mine - a.crowd));

  // ---- People in what you've watched.
  const tally = (role: 'cast' | 'crew') => {
    const m = new Map<number, { name: string; titles: number; ratings: number[] }>();
    for (const id of watchedTitles) {
      const ps = (get(id)?.people ?? []).filter((p) => (role === 'cast' ? p.role === 'cast' : p.role !== 'cast'));
      for (const p of new Map(ps.map((x) => [x.id, x])).values()) {
        const cur = m.get(p.id) ?? { name: p.name, titles: 0, ratings: [] };
        cur.titles++;
        if (lib.ratings[id]) cur.ratings.push(toStars(lib.ratings[id]));
        m.set(p.id, cur);
      }
    }
    return [...m]
      .filter(([, v]) => v.titles >= 2)
      .map(([id, v]) => ({ id, name: v.name, titles: v.titles, avg: avgOf(v.ratings) }))
      .sort((a, b) => b.titles - a.titles || (b.avg ?? 0) - (a.avg ?? 0))
      .slice(0, 8);
  };

  // ---- Episodes.
  const eps: Insights['shows']['topEpisodes'] = [];
  let bestByEpisodes: Insights['shows']['bestByEpisodes'];
  let epCount = 0;
  for (const [id, byKey] of Object.entries(lib.episodeRatings)) {
    const t = get(id);
    const vals = Object.entries(byKey);
    epCount += vals.length;
    for (const [ep, r] of vals) {
      const e = t?.episodes.find((x) => episodeKey(x) === ep);
      eps.push({ id, ep, rating: toStars(r), title: e?.title ?? '' });
    }
    if (vals.length >= 3) {
      const avg = avgOf(vals.map(([, r]) => toStars(r)))!;
      if (!bestByEpisodes || avg > bestByEpisodes.avg) bestByEpisodes = { id, avg, count: vals.length };
    }
  }

  return {
    totals: {
      minutes: tvMinutes + movieMinutes,
      tvMinutes,
      movieMinutes,
      episodes,
      movies,
      showsStarted,
      showsFinished,
      dropped: lib.dropped.length,
      avgEpisodeMin: episodes ? Math.round(tvMinutes / episodes) : 0,
    },
    rhythm: {
      dated: live.length,
      since: since ? new Date(since).toISOString() : undefined,
      heat,
      weekdays,
      dayParts: ['Morning', 'Afternoon', 'Evening', 'Late night'].map((label, i) => ({ label, minutes: parts[i] })),
      streak,
      longestStreak,
      thisWeek: sumDays(0, dow + 1),
      lastWeek: sumDays(dow + 1, dow + 8),
      last30: sumDays(0, 30),
      binge,
      busiestDay,
    },
    taste: {
      genres,
      favoriteGenre,
      decades: [...decades].map(([decade, titles]) => ({ decade, titles })).sort((a, b) => a.decade - b.decade),
    },
    critic: {
      rated: rated.length,
      avg: rated.length ? sum / rated.length : undefined,
      spread,
      vsCrowd: diffs.length >= 3 ? avgOf(diffs.map((d) => d.mine - d.crowd)) : undefined,
      compared: diffs.length,
      lovedMore: byDiff.filter((d) => d.mine - d.crowd >= 0.75).slice(0, 3),
      likedLess: byDiff.filter((d) => d.mine - d.crowd <= -0.75).reverse().slice(0, 3),
      episodeRatings: epCount,
    },
    people: { actors: tally('cast'), directors: tally('crew') },
    shows: {
      topEpisodes: eps.sort((a, b) => b.rating - a.rating).slice(0, 5),
      bestByEpisodes,
      longestFinished,
    },
  };
}
