import { useMemo, useState } from 'react';
import { Avatar, initialsOf } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { fmtStars } from '../../lib/rating';
import { goBack } from '../../lib/router';
import { fmtHours, profileStats, topCandidates } from '../../lib/stats';
import { showToast } from '../../lib/toast';
import { useCatalog } from '../../state/catalog';
import { TOP_MAX, useLibrary } from '../../state/library';
import { badgeStates } from '../../lib/badges';
import { Badges } from './Badges';
import { TopTen } from './TopTen';

/** Your profile: what you've watched, your all-time Top 10, and your taste at a glance. */
export function Profile() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const stats = useMemo(() => profileStats(lib, get), [lib, get]);
  const [naming, setNaming] = useState(false);
  const name = lib.name || 'You';

  const fillFromRatings = () => {
    const picks = topCandidates(lib).filter((id) => lib.ratings[id]).slice(0, TOP_MAX);
    lib.setTop(picks);
    showToast(`Added your ${picks.length} top rated`);
  };

  const tiles = [
    { value: fmtHours(stats.minutes), label: 'Hours watched' },
    { value: stats.episodes.toLocaleString(), label: stats.episodes === 1 ? 'Episode' : 'Episodes' },
    { value: stats.movies.toLocaleString(), label: stats.movies === 1 ? 'Movie' : 'Movies' },
    { value: stats.showsFinished.toLocaleString(), label: stats.showsFinished === 1 ? 'Show finished' : 'Shows finished' },
  ];
  const maxGenre = stats.genres[0]?.count ?? 1;
  const maxRating = Math.max(1, ...stats.ratingCounts);

  return (
    <main className="screen profile">
      <header className="list-detail__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
      </header>

      <section className="profile__head">
        <Avatar person={{ name, initials: initialsOf(lib.name), avatarColor: 'var(--avatar-3)' }} size={72} />
        <div className="profile__who">
          <h1 className="t-page-title">{name}</h1>
          <button type="button" className="section__link" onClick={() => setNaming(true)}>
            {lib.name ? 'Edit name' : 'Add your name'}
          </button>
        </div>
      </section>

      <section className="profile__stats" aria-label="Your stats">
        {tiles.map((t) => (
          <div key={t.label} className="stat-tile">
            <span className="stat-tile__value">{t.value}</span>
            <span className="stat-tile__label">{t.label}</span>
          </div>
        ))}
      </section>

      <TopTen onFillFromRatings={Object.keys(lib.ratings).length > 0 ? fillFromRatings : undefined} />

      <Badges states={badgeStates(stats, lib)} />

      {stats.genres.length > 0 && (
        <section className="profile__section" aria-labelledby="fav-genres">
          <h2 id="fav-genres" className="t-section-title">
            Favorite Genres
          </h2>
          <ul className="genre-bars">
            {stats.genres.map((g) => (
              <li key={g.name}>
                <span className="genre-bars__name">{g.name}</span>
                <span className="genre-bars__track" aria-hidden="true">
                  <span className="genre-bars__fill" style={{ width: `${(g.count / maxGenre) * 100}%` }} />
                </span>
                <span className="genre-bars__count">{g.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {stats.ratingTotal > 0 && (
        <section className="profile__section" aria-labelledby="how-you-rate">
          <div className="profile__section-head">
            <h2 id="how-you-rate" className="t-section-title">
              How You Rate
            </h2>
            <span className="t-caption">
              {stats.ratingTotal} rated · avg ★ {fmtStars(Math.round((stats.ratingAverage ?? 0) * 10) / 10)}
            </span>
          </div>
          <div
            className="rating-hist"
            role="img"
            aria-label={stats.ratingCounts.map((c, i) => `${c} at ${fmtStars((i + 1) / 2)} stars`).join(', ')}
          >
            {stats.ratingCounts.map((c, i) => (
              <span key={i} className="rating-hist__col">
                <span className={`rating-hist__bar${c === maxRating && c > 0 ? ' is-top' : ''}`} style={{ height: `${c ? Math.max(6, (c / maxRating) * 100) : 0}%` }} />
              </span>
            ))}
          </div>
          <div className="rating-hist__axis" aria-hidden="true">
            <span>★ .5</span>
            <span>★ 5</span>
          </div>
        </section>
      )}

      {naming && <NameSheet current={lib.name} onSave={lib.setName} onClose={() => setNaming(false)} />}
    </main>
  );
}

function NameSheet({ current, onSave, onClose }: { current: string; onSave: (n: string) => void; onClose: () => void }) {
  const [value, setValue] = useState(current);
  const save = () => {
    onSave(value);
    onClose();
  };
  return (
    <Sheet title="Your name" subtitle="Friends will see this once accounts arrive." onClose={onClose}>
      <form
        className="name-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="visually-hidden" htmlFor="profile-name">
          Your name
        </label>
        <input id="profile-name" className="text-input" value={value} maxLength={40} autoComplete="name" placeholder="Your name" onChange={(e) => setValue(e.target.value)} />
        <Button variant="primary" type="submit">
          Save
        </Button>
      </form>
    </Sheet>
  );
}
