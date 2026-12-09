import { titleHold } from '../../components/TitleActions';
import { useMemo } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { goBack, navigate } from '../../lib/router';
import { dayHeading, upcomingFor, type UpcomingItem } from '../../lib/upcoming';
import { useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

export function UpcomingRow({ item, showDay = false }: { item: UpcomingItem; showDay?: boolean }) {
  return (
    <li>
      <button type="button" className="up-row" {...titleHold(item.show.id)} onClick={() => navigate({ name: 'show', id: item.show.id })}>
        <Artwork art={item.show.artwork} kind="poster" size="w92" alt="" className="up-row__poster" />
        <span className="up-row__text">
          <span className="t-row-title">{item.show.title}</span>
          <span className="t-caption">
            {item.show.kind === 'movie' && <span className="kind-tag kind-tag--movie">Movie</span>}
            {[item.show.kind === 'movie' ? undefined : item.label, item.detail].filter(Boolean).join(' · ')}
          </span>
        </span>
        {showDay && <span className="up-row__day">{dayHeading(item.date)}</span>}
      </button>
    </li>
  );
}

/** Coming Up: new episodes and movie release days for everything you follow, by day. */
export function Upcoming() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const items = useMemo(() => upcomingFor(lib, get), [lib, get]);
  const days = useMemo(() => {
    const map = new Map<string, UpcomingItem[]>();
    for (const it of items) map.set(it.date, [...(map.get(it.date) ?? []), it]);
    return [...map];
  }, [items]);

  return (
    <main className="screen upcoming">
      <header className="list-detail__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
      </header>
      <div className="list-detail__head">
        <h1 className="t-page-title">Coming Up</h1>
        <p className="t-caption">New episodes and releases for what you follow</p>
      </div>

      {days.length === 0 ? (
        <p className="list-detail__empty">Nothing dated yet. When your shows announce new episodes or your movies get a release day, they’ll show up here.</p>
      ) : (
        days.map(([date, its]) => (
          <section key={date} className="up-day" aria-label={dayHeading(date)}>
            <h2 className="up-day__head">{dayHeading(date)}</h2>
            <ul className="up-list">
              {its.map((it) => (
                <UpcomingRow key={it.key} item={it} />
              ))}
            </ul>
          </section>
        ))
      )}
    </main>
  );
}
