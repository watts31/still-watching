import { useEffect, useMemo, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar, initialsOf } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { openTour } from '../../components/Tour';
import { FocusPicker } from '../../components/FocusPicker';
import { Sheet } from '../../components/Sheet';
import { ProviderLogo } from '../../components/WhereToWatchSheet';
import { badgeStates } from '../../lib/badges';
import { fmtStars, toStars } from '../../lib/rating';
import { goBack, navigate } from '../../lib/router';
import { fmtHours, profileStats, topCandidates, type ProfileStats } from '../../lib/stats';
import { supabase } from '../../lib/supabase';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { kindOf, useCatalog } from '../../state/catalog';
import { toPerson, useFriends, type ActivityItem, type ActivityKind } from '../../state/friends';
import { TOP_MAX, useLibrary } from '../../state/library';
import { FeedList } from '../Friends/FeedList';
import { Badges } from './Badges';
import { SignInSheet } from './SignInSheet';
import { AccountPanel, ServicesPicker } from '../Settings/Settings';
import { TopTen } from './TopTen';
import { AvatarPicker } from './AvatarPicker';
import { UsernameSheet } from '../Friends/UsernameSheet';

type Section = 'top10' | 'ratings' | 'badges' | 'stats' | 'activity' | 'focus' | 'services' | 'account';
const TITLES: Record<Section, string> = {
  top10: 'Your Top 10',
  ratings: 'Ratings',
  badges: 'Badges',
  stats: 'Stats & Taste',
  activity: 'Activity',
  focus: 'Shows or Movies',
  services: 'Streaming Services',
  account: 'Account',
};

/** Your profile: your picture and name up top, then everything else one tap away. */
export function Profile() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const account = useAccount();
  const fr = useFriends();
  const [pickingHandle, setPickingHandle] = useState(false);
  const stats = useMemo(() => profileStats(lib, get), [lib, get]);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const name = lib.name || 'You';
  const badges = badgeStates(stats, lib);
  const earned = badges.reduce((n, b) => n + b.level, 0);
  const go = (id: Section) => navigate({ name: 'me', id });

  const mine: { id: Section; label: string; detail?: string }[] = [
    { id: 'top10', label: 'Your Top 10', detail: lib.top.length ? `${lib.top.length} of 10` : undefined },
    { id: 'ratings', label: 'Ratings', detail: stats.ratingTotal ? String(stats.ratingTotal) : undefined },
    { id: 'badges', label: 'Badges', detail: `${earned} earned` },
    { id: 'stats', label: 'Stats & Taste', detail: `${fmtHours(stats.minutes)} hrs` },
    { id: 'activity', label: 'Activity' },
  ];

  return (
    <main className="screen profile">
      <header className="me-bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={26} strokeWidth={2} />
        </button>
      </header>

      <section className="me-hero">
        <button type="button" className="me-hero__pic" aria-label="Change profile picture" onClick={() => setPicking(true)}>
          <Avatar person={{ id: 'me', name, initials: initialsOf(lib.name), avatarColor: 'var(--avatar-3)' }} size={116} />
        </button>
        <h1 className="me-hero__name">{name}</h1>
        {fr.myUsername && <p className="me-hero__handle">@{fr.myUsername}</p>}
        {lib.bio && <p className="me-hero__bio">{lib.bio}</p>}
        <p className="me-hero__stats">
          {fmtHours(stats.minutes)} hours · {stats.ratingTotal} rated
          {account.session ? ` · ${fr.friends.length} friend${fr.friends.length === 1 ? '' : 's'}` : ''}
        </p>
        <button type="button" className="me-hero__edit" onClick={() => setEditing(true)}>
          Edit Profile
        </button>
      </section>

      <nav className="me-menu" aria-label="Your stuff">
        {mine.map((r) => (
          <button key={r.id} type="button" className="me-row" onClick={() => go(r.id)}>
            <span className="me-row__label">{r.label}</span>
            {r.detail && <span className="me-row__detail">{r.detail}</span>}
            <Icon name="chevronRight" size={24} strokeWidth={1.6} />
          </button>
        ))}
      </nav>

      <nav className="me-menu" aria-label="Settings">
        <button type="button" className="me-row" onClick={() => go('focus')}>
          <span className="me-row__label">Shows or Movies</span>
          <span className="me-row__value">{lib.focus === 'movie' ? 'Mostly movies' : lib.focus === 'tv' ? 'Mostly shows' : 'Both'}</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </button>
        <button type="button" className="me-row" onClick={() => go('services')}>
          <span className="me-row__label">Streaming Services</span>
          <span className="me-row__detail">
            {lib.services.length ? (
              <span className="me-row__logos">
                {lib.services.slice(0, 3).map((sv) => (
                  <ProviderLogo key={sv.id} provider={sv} size={22} />
                ))}
              </span>
            ) : (
              'Add yours'
            )}
          </span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </button>
        <button type="button" className="me-row" onClick={() => go('account')}>
          <span className="me-row__label">Account</span>
          {account.session === null && <span className="me-row__detail">Not signed in</span>}
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </button>
        <button type="button" className="me-row" onClick={openTour}>
          <span className="me-row__label">Take the Tour</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </button>
        <a className="me-row" href={`${import.meta.env.BASE_URL}privacy.html`}>
          <span className="me-row__label">Privacy & Legal</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </a>
        {account.session ? (
          <button
            type="button"
            className="me-row"
            onClick={async () => {
              if (!confirmOut) return setConfirmOut(true);
              await account.signOut();
              setConfirmOut(false);
              showToast('Signed out. Your library is safe in your account');
            }}
          >
            <span className="me-row__label">{confirmOut ? 'Tap again to sign out' : 'Sign Out'}</span>
            <Icon name="chevronRight" size={24} strokeWidth={1.6} />
          </button>
        ) : (
          <button type="button" className="me-row" onClick={() => setSigningIn(true)}>
            <span className="me-row__label">Sign In</span>
            <span className="me-row__detail">Save your library</span>
            <Icon name="chevronRight" size={24} strokeWidth={1.6} />
          </button>
        )}
      </nav>

      <p className="me-version">Still Watching? · test build</p>

      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
      {editing && (
        <EditProfileSheet
          onClose={() => setEditing(false)}
          onPicture={() => {
            setEditing(false);
            setPicking(true);
          }}
          onUsername={() => {
            setEditing(false);
            setPickingHandle(true);
          }}
        />
      )}
      {pickingHandle && (
        <UsernameSheet onClose={() => setPickingHandle(false)} />
      )}
      {picking && <AvatarPicker onClose={() => setPicking(false)} />}
    </main>
  );
}

/** One section of your profile on its own page: back arrow, centered title. */
export function MePage({ id }: { id: string }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  const stats = useMemo(() => profileStats(lib, get), [lib, get]);
  const section = (id in TITLES ? id : 'stats') as Section;
  return (
    <main className="screen profile me-page">
      <header className="me-bar me-bar--titled">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={26} strokeWidth={2} />
        </button>
        <h1 className="me-bar__title">{TITLES[section]}</h1>
        <span className="me-bar__spacer" aria-hidden="true" />
      </header>
      {section === 'top10' && <TopTenPage />}
      {section === 'ratings' && <RatingsTab />}
      {section === 'badges' && <Badges states={badgeStates(stats, lib)} />}
      {section === 'stats' && <StatsPage stats={stats} />}
      {section === 'activity' && <ActivityTab />}
      {section === 'focus' && (
        <section className="settings__section">
          <p className="settings__note">What do you watch more? We’ll put it front and center on Home, in Discover, and in Flick Pick.</p>
          <FocusPicker />
        </section>
      )}
      {section === 'services' && <ServicesPicker />}
      {section === 'account' && <AccountPanel />}
    </main>
  );
}

function TopTenPage() {
  const lib = useLibrary();
  const fillFromRatings = () => {
    const picks = topCandidates(lib).filter((id) => lib.ratings[id]).slice(0, TOP_MAX);
    lib.setTop(picks);
    showToast(`Added your ${picks.length} top rated`);
  };
  return <TopTen onFillFromRatings={Object.keys(lib.ratings).length > 0 ? fillFromRatings : undefined} />;
}

/* ---------- Overview ---------- */

function StatsPage({ stats }: { stats: ProfileStats }) {
  const maxGenre = stats.genres[0]?.count ?? 1;
  const maxRating = Math.max(1, ...stats.ratingCounts);
  const tiles = [
    { value: fmtHours(stats.minutes), label: 'Hours watched' },
    { value: stats.episodes.toLocaleString(), label: stats.episodes === 1 ? 'Episode' : 'Episodes' },
    { value: stats.movies.toLocaleString(), label: stats.movies === 1 ? 'Movie' : 'Movies' },
    { value: stats.showsFinished.toLocaleString(), label: stats.showsFinished === 1 ? 'Show finished' : 'Shows finished' },
  ];

  return (
    <>
      <section className="profile__stats" aria-label="Your stats">
        {tiles.map((t) => (
          <div key={t.label} className="stat-tile">
            <span className="stat-tile__value">{t.value}</span>
            <span className="stat-tile__label">{t.label}</span>
          </div>
        ))}
      </section>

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
          <div className="rating-hist" role="img" aria-label={stats.ratingCounts.map((c, i) => `${c} at ${fmtStars((i + 1) / 2)} stars`).join(', ')}>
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
    </>
  );
}

/* ---------- Ratings ---------- */

type Sort = 'high' | 'low' | 'az';

function RatingsTab() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const [kind, setKind] = useState<'all' | 'tv' | 'movie'>('all');
  const [sort, setSort] = useState<Sort>('high');
  const episodeCount = Object.values(lib.episodeRatings).reduce((n, r) => n + Object.keys(r).length, 0);
  const rows = Object.entries(lib.ratings)
    .filter(([id]) => kind === 'all' || kindOf(id) === kind)
    .map(([id, r]) => ({ id, r, show: get(id) }))
    .sort((a, b) => (sort === 'high' ? b.r - a.r : sort === 'low' ? a.r - b.r : 0) || (a.show?.title ?? '').localeCompare(b.show?.title ?? ''));

  if (!Object.keys(lib.ratings).length) {
    return <p className="profile-empty">Rate shows and movies from their pages and they’ll all be here, ready to sort.</p>;
  }

  return (
    <section className="profile__section">
      <div className="ratings-controls">
        <div className="list-filter" role="tablist" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['tv', 'Shows'],
              ['movie', 'Movies'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className={`genre-chip${kind === k ? ' is-active' : ''}`} onClick={() => setKind(k)}>
              {label}
            </button>
          ))}
        </div>
        <label className="sort-select">
          <span className="visually-hidden">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="high">Highest first</option>
            <option value="low">Lowest first</option>
            <option value="az">A–Z</option>
          </select>
        </label>
      </div>
      <p className="t-caption ratings-count">
        {rows.length} rated{episodeCount ? ` · ${episodeCount} episode${episodeCount === 1 ? '' : 's'} rated` : ''}
      </p>
      <ul className="rated-list">
        {rows.map(({ id, r, show }) => (
          <li key={id}>
            <button type="button" className="rated-row" onClick={() => navigate({ name: 'show', id })}>
              <Artwork art={show?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w92" alt="" className="rated-row__poster" />
              <span className="rank-row__text">
                <span className="t-row-title">{show?.title || ' '}</span>
                <span className="t-caption">{[kindOf(id) === 'movie' ? 'Movie' : 'Show', show?.year].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="rated-row__stars">
                <span className="trio__star">★</span>
                {fmtStars(toStars(r))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Activity ---------- */

function ActivityTab() {
  const account = useAccount();
  const lib = useLibrary();
  const [items, setItems] = useState<ActivityItem[] | null>(null);

  useEffect(() => {
    const me = account.userId;
    if (!me) return;
    let alive = true;
    supabase
      .from('activity')
      .select('id, user_id, kind, title_id, title, rating, created_at')
      .eq('user_id', me)
      .order('created_at', { ascending: false })
      .limit(60)
      .then(({ data }) => {
        if (!alive) return;
        const person = toPerson(me, lib.name || 'You');
        setItems(
          ((data ?? []) as unknown as { id: number; kind: ActivityKind; title_id: string; title: string; rating: number | null; created_at: string }[]).map((a) => ({
            id: a.id,
            person,
            kind: a.kind,
            titleId: a.title_id,
            title: a.title,
            rating: a.rating ?? undefined,
            at: a.created_at,
          })),
        );
      });
    return () => {
      alive = false;
    };
  }, [account.userId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (account.session === null) return <p className="profile-empty">Sign in and your ratings, finishes and adds show up here, and in your friends’ feeds.</p>;
  if (items === null) return <p className="profile-empty">Loading…</p>;
  if (!items.length) return <p className="profile-empty">Nothing yet. Rate something or finish a show and it’ll show up here.</p>;
  return (
    <section className="profile__section profile-activity">
      <FeedList items={items} hideName />
    </section>
  );
}

/* ---------- Edit ---------- */

function EditProfileSheet({ onClose, onPicture, onUsername }: { onClose: () => void; onPicture: () => void; onUsername: () => void }) {
  const lib = useLibrary();
  const fr = useFriends();
  const [name, setName] = useState(lib.name);
  const [bio, setBio] = useState(lib.bio);
  return (
    <Sheet title="Edit Profile" subtitle="Friends see your name, bio and Top 10." onClose={onClose}>
      <form
        className="edit-profile"
        onSubmit={(e) => {
          e.preventDefault();
          lib.setName(name);
          lib.setBio(bio);
          showToast('Profile saved');
          onClose();
        }}
      >
        <button type="button" className="edit-profile__pic" onClick={onPicture}>
          <Avatar person={{ id: 'me', name: lib.name || 'You', initials: initialsOf(lib.name), avatarColor: 'var(--avatar-3)' }} size={56} />
          <span className="section__link">Change picture</span>
        </button>
        <label className="field">
          <span className="field__label">Name</span>
          <input className="text-input" value={name} maxLength={40} autoComplete="name" placeholder="Your name" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span className="field__label">
            Bio <span className="field__count">{bio.length}/140</span>
          </span>
          <textarea className="text-input field__area" value={bio} maxLength={140} rows={3} placeholder="e.g. Prestige TV, comfort sitcoms, anything with Pedro Pascal" onChange={(e) => setBio(e.target.value)} />
        </label>
        {fr.usernamesReady && (
          <button type="button" className="settings__row settings__link" onClick={onUsername}>
            <span>Username</span>
            <span className="settings__value">
              {fr.myUsername ? `@${fr.myUsername}` : 'Pick one'} <Icon name="chevronRight" size={16} />
            </span>
          </button>
        )}
        <button
          type="button"
          className="settings__row settings__link"
          onClick={() => {
            onClose();
            navigate({ name: 'settings' });
          }}
        >
          <span>Streaming services</span>
          <span className="settings__value">
            {lib.services.length ? `${lib.services.length} selected` : 'Add yours'} <Icon name="chevronRight" size={16} />
          </span>
        </button>
        <Button variant="primary" type="submit">
          Save
        </Button>
      </form>
    </Sheet>
  );
}
