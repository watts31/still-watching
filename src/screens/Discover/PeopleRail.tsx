import { useEffect, useMemo, useState } from 'react';
import { MOVIE_KEY } from '../../data/types';
import { navigate } from '../../lib/router';
import { imageUrl, personDetails } from '../../lib/tmdb';
import { useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

/** "Actors You Keep Watching": people who show up again and again in what you've watched. */
export function PeopleRail() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const top = useMemo(() => {
    const count = new Map<number, { name: string; n: number }>();
    for (const id of lib.shows) {
      const show = get(id);
      if (!show?.people?.length) continue;
      const w = lib.watchedSet(id);
      const seen = Boolean(lib.ratings[id]) || (show.kind === 'movie' ? w.has(MOVIE_KEY) : w.size > 0);
      if (!seen) continue;
      for (const p of show.people) {
        if (p.role === 'creator') continue;
        const c = count.get(p.id) ?? { name: p.name, n: 0 };
        c.n++;
        count.set(p.id, c);
      }
    }
    return [...count.entries()]
      .filter(([, c]) => c.n >= 2)
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, 12)
      .map(([id, c]) => ({ id, ...c }));
  }, [lib.shows, lib.ratings, get]); // eslint-disable-line react-hooks/exhaustive-deps

  if (top.length < 3) return null;
  return (
    <section className="section people-rail" aria-labelledby="people-rail">
      <div className="section__head">
        <h2 id="people-rail" className="t-section-title">
          Actors You Keep Watching
        </h2>
      </div>
      <div className="related__row" role="list">
        {top.map((p) => (
          <Face key={p.id} id={p.id} name={p.name} n={p.n} />
        ))}
      </div>
    </section>
  );
}

export function Face({ id, name, n, caption }: { id: number; name: string; n: number; caption?: string }) {
  const [photo, setPhoto] = useState<string | undefined>();
  useEffect(() => {
    let alive = true;
    personDetails(id)
      .then((d) => alive && setPhoto(d.profilePath))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);
  return (
    <button type="button" role="listitem" className="face" onClick={() => navigate({ name: 'person', id: String(id) })}>
      <span className="face__photo">{photo ? <img src={imageUrl(photo, 'w154')} alt="" loading="lazy" /> : name.slice(0, 1)}</span>
      <span className="face__name">{name}</span>
      <span className="t-caption">{caption ?? `${n} you’ve seen`}</span>
    </button>
  );
}
