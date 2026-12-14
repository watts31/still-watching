import { epLabelFromKey } from '../../lib/progress';
import { openYearInReview } from '../../components/YearInReview';
import { THEMES } from '../../lib/themes';
import { Appearance } from './Appearance';
import { Insights } from './Insights';
import { titleHold } from '../../components/TitleActions';
import { RewatchHistory, rewatchData } from './RewatchHistory';
import { PremiumTag, openPremium } from '../../components/Premium';
import { openRateMore } from '../../components/RateMore';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar, initialsOf } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { openTour } from '../../components/Tour';
import { FocusPicker } from '../../components/FocusPicker';
import { Sheet } from '../../components/Sheet';
import { ProviderLogo } from '../../components/WhereToWatchSheet';
import { badgeStates, tierClass } from '../../lib/badges';
import { BadgeMedal } from '../../components/BadgeMedal';
import { fmtStars, toStars } from '../../lib/rating';
import { goBack, navigate } from '../../lib/router';
import { fmtHours, profileStats, topCandidates, type ProfileStats } from '../../lib/stats';
import { supabase } from '../../lib/supabase';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { kindOf, useCatalog } from '../../state/catalog';
import { toPerson, useFriends, type ActivityItem, type ActivityKind } from '../../state/friends';
import { TOP_MAX, isQuiet, useLibrary } from '../../state/library';
import { FeedList } from '../Friends/FeedList';
import { Badges } from './Badges';
import { SignInSheet } from './SignInSheet';
import { AccountPanel, NotifyToggles, ServicesPicker } from '../Settings/Settings';
import { QuietButton, QuietSheet } from '../../components/QuietSheet';
import { TopTen } from './TopTen';
import { AvatarPicker } from './AvatarPicker';
import { SaveAccountSheet } from './SaveAccountSheet';
import { Importer } from './Importer';
import { UsernameSheet } from '../Friends/UsernameSheet';

type Section = 'import' | 'top10' | 'rewatches' | 'insights' | 'appearance' | 'ratings' | 'badges' | 'stats' | 'activity' | 'settings' | 'focus' | 'services' | 'account' | 'alerts';
const TITLES: Record<Section, string> = {
  import: 'Import',
  top10: 'Your Top 10',
  rewatches: 'Rewatch History',
  insights: 'Insights',
  appearance: 'Appearance',
  ratings: 'Ratings',
  badges: 'Badges',
  stats: 'Stats & Taste',
  activity: 'Activity',
  settings: 'Settings',
  focus: 'Shows or Movies',
  services: 'Streaming Services',
  account: 'Account',
  alerts: 'Sharing & Alerts',
};

/** Your profile, as a showcase: who you are, your Top 10, badges, taste and latest ratings. Settings live behind the gear. */
export function Profile() {
  const lib = useLibrary();
  const { get } = useCatalog();
  const account = useAccount();
  const fr = useFriends();
  const [pickingHandle, setPickingHandle] = useState(false);
  const stats = useMemo(() => profileStats(lib, get), [lib, get]);
  const [editing, setEditing] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [picking, setPicking] = useState(false);
  const name = lib.name || 'You';
  const badges = badgeStates(stats, lib);
  const go = (id: Section) => navigate({ name: 'me', id });

  // Best badges first: highest tier, then closest to the next one.
  const shownBadges = [...badges].sort((a, b) => b.level - a.level || b.toNext - a.toNext).slice(0, 4);
  const maxGenre = Math.max(1, ...stats.genres.map((g) => g.count));
  const recentRated = recentRatings(lib).slice(0, 3);

  return (
    <main className="screen profile">
      <header className="me-bar me-bar--split">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={26} strokeWidth={2} />
        </button>
        <button type="button" className="icon-btn" aria-label="Settings" onClick={() => go('settings')}>
          <Icon name="gear" size={22} />
        </button>
      </header>

      <section className="me-hero">
        <button type="button" className="me-hero__pic" aria-label="Change profile picture" onClick={() => setPicking(true)}>
          <Avatar person={{ id: 'me', name, initials: initialsOf(lib.name), avatarColor: 'var(--avatar-3)' }} size={116} />
        </button>
        <h1 className="me-hero__name">{name}</h1>
        {account.premium && <PremiumTag onClick={openPremium} />}
        {fr.myUsername && <p className="me-hero__handle">@{fr.myUsername}</p>}
        {lib.bio && <p className="me-hero__bio">{lib.bio}</p>}
        <div className="me-hero__actions">
          <button type="button" className="me-hero__edit" onClick={() => setEditing(true)}>
            Edit Profile
          </button>
          {account.session && <QuietButton className="me-hero__quiet" onClick={() => setQuiet(true)} />}
        </div>
      </section>
      {quiet && <QuietSheet onClose={() => setQuiet(false)} />}

      <div className="me-tiles">
        <button type="button" className="me-tile" onClick={() => go('stats')}>
          <b>{fmtHours(stats.minutes)}</b>
          <span>Hours</span>
        </button>
        <button type="button" className="me-tile" onClick={() => go('ratings')}>
          <b>{stats.ratingTotal}</b>
          <span>Rated</span>
        </button>
        {account.session ? (
          <button type="button" className="me-tile" onClick={() => navigate({ name: 'friends' })}>
            <b>{fr.friends.length}</b>
            <span>{fr.friends.length === 1 ? 'Friend' : 'Friends'}</span>
          </button>
        ) : (
          <button type="button" className="me-tile" onClick={() => go('badges')}>
            <b>{badges.reduce((n, x) => n + x.level, 0)}</b>
            <span>Badges</span>
          </button>
        )}
      </div>

      <MeSection title="Your Top 10" link={lib.top.length ? 'See all' : undefined} onLink={() => go('top10')}>
        {lib.top.length ? (
          <div className="me-top">
            {lib.top.slice(0, 10).map((id, i) => {
              const t = get(id);
              return (
                <button key={id} type="button" className="me-top__item" {...titleHold(id)} onClick={() => navigate({ name: 'show', id })} aria-label={`${i + 1}. ${t?.title ?? ''}`}>
                  <span className="me-top__rank">{i + 1}</span>
                  <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" alt="" className="me-top__poster" />
                </button>
              );
            })}
          </div>
        ) : (
          <button type="button" className="me-empty" onClick={() => go('top10')}>
            <Icon name="plus" size={18} strokeWidth={2.2} /> Pick your all-time favorites
          </button>
        )}
      </MeSection>

      <MeSection title="Badges" link="See all" onLink={() => go('badges')}>
        <div className="me-badges">
          {shownBadges.map((b) => (
            <button key={b.badge.id} type="button" className="me-badge" onClick={() => go('badges')}>
              <BadgeMedal glyph={b.badge.glyph} tier={tierClass(b)} nextTier={b.maxed ? '' : tierClass(b, b.level + 1)} progress={b.toNext} maxed={b.maxed} size={58} />
              <span>{b.badge.name}</span>
            </button>
          ))}
        </div>
      </MeSection>

      {stats.genres.length > 0 && (
        <MeSection title="Your Taste" link="See all" onLink={() => go('stats')}>
          <ul className="me-taste">
            {stats.genres.slice(0, 3).map((g) => (
              <li key={g.name}>
                <span className="me-taste__name">{g.name}</span>
                <span className="me-taste__bar">
                  <span style={{ width: `${(g.count / maxGenre) * 100}%` }} />
                </span>
                <span className="me-taste__n">{g.count}</span>
              </li>
            ))}
          </ul>
        </MeSection>
      )}

      {recentRated.length > 0 && (
        <MeSection title="Recently Rated" link="See all" onLink={() => go('ratings')}>
          <ul className="me-rated">
            {recentRated.map(({ id, ep, rating }) => {
              const t = get(id);
              return (
                <li key={id}>
                  <button type="button" className="me-rated__row" {...titleHold(id)} onClick={() => navigate({ name: 'show', id })}>
                    <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w92" alt="" className="me-rated__poster" />
                    <span className="me-rated__title">
                      {t?.title ?? '\u00a0'}
                      {ep && <span className="me-rated__ep">{epLabelFromKey(ep)}</span>}
                    </span>
                    <span className="me-rated__stars">★ {fmtStars(toStars(rating))}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </MeSection>
      )}

      {(account.premium || account.isAdmin) && (
        <button type="button" className="yir-entry" onClick={() => openYearInReview()}>
          <span className="yir-entry__year">{new Date().getFullYear()}</span>
          <span className="yir-entry__text">
            <b>Your Year in Review</b>
            <span>Your year in watching, slide by slide</span>
          </span>
          <Icon name="chevronRight" size={20} strokeWidth={2} />
        </button>
      )}
      {(account.premium || account.isAdmin) && (
        <button type="button" className="thought-add rate-more-entry rwh-entry" onClick={() => go('insights')}>
          <Icon name="star" size={18} strokeWidth={2} />
          <span>
            <span className="rwh-entry__title">
              Insights <PremiumTag />
            </span>
            <span className="t-caption">Your rhythm, taste, streaks and more</span>
          </span>
          <Icon name="chevronRight" size={18} strokeWidth={2} />
        </button>
      )}
      {(account.premium || account.isAdmin) && lib.rewatchedIds.length > 0 && <RewatchEntry />}

      <button type="button" className="thought-add rate-more-entry" onClick={() => openRateMore()}>
        <Icon name="star" size={18} strokeWidth={2} />
        <span>
          Rate More
          <span className="t-caption">Rate a quick run of movies and shows you’ve seen</span>
        </span>
        <Icon name="chevronRight" size={18} strokeWidth={2} />
      </button>

      <p className="me-version">Still Watching? · test build</p>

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
      {pickingHandle && <UsernameSheet onClose={() => setPickingHandle(false)} />}
      {picking && <AvatarPicker onClose={() => setPicking(false)} />}
    </main>
  );
}

function MeSection({ title, link, onLink, children }: { title: string; link?: string; onLink: () => void; children: ReactNode }) {
  return (
    <section className="me-section">
      <div className="me-section__head">
        <h2 className="t-section-title">{title}</h2>
        {link && (
          <button type="button" className="section__link" onClick={onLink}>
            {link}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** Settings, one home for each: preferences, account, help. */
function SettingsPage() {
  const lib = useLibrary();
  const account = useAccount();
  const [signingIn, setSigningIn] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const go = (id: Section) => navigate({ name: 'me', id });
  return (
    <>
      <p className="me-group">Preferences</p>
      <nav className="me-menu" aria-label="Preferences">
        <button type="button" className="me-row" onClick={() => go('focus')}>
          <span className="me-row__label">Shows or Movies</span>
          <span className="me-row__value">{lib.focus === 'movie' ? 'Mostly movies' : lib.focus === 'tv' ? 'Mostly shows' : 'Both'}</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </button>
        {(account.premium || account.isAdmin) && (
          <button type="button" className="me-row" onClick={() => go('appearance')}>
            <span className="me-row__label">Appearance</span>
            <span className="me-row__value">{account.premium ? (THEMES.find((t) => t.id === lib.theme)?.name ?? 'Classic') : 'Premium'}</span>
            <Icon name="chevronRight" size={24} strokeWidth={1.6} />
          </button>
        )}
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
        {account.session && (
          <button type="button" className="me-row" onClick={() => go('alerts')}>
            <span className="me-row__label">Sharing & Alerts</span>
            {isQuiet(lib.data) && <span className="me-row__value">Quiet</span>}
            <Icon name="chevronRight" size={24} strokeWidth={1.6} />
          </button>
        )}
      </nav>

      <p className="me-group">Account</p>
      <nav className="me-menu" aria-label="Account">
        {account.isGuest && (
          <button type="button" className="me-row me-row--save" onClick={() => setSaving(true)}>
            <span className="me-row__label">Save Your Account</span>
            <span className="me-row__value">Guest</span>
            <Icon name="chevronRight" size={24} strokeWidth={1.6} />
          </button>
        )}
        <button type="button" className="me-row" onClick={() => go('import')}>
          <span className="me-row__label">Import from Another App</span>
          <span className="me-row__value">Letterboxd, IMDb</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </button>
        {account.session ? (
          <>
            {/* Only shown to Premium accounts and admins until Premium is announced. */}
            {(account.premium || account.isAdmin) && (
              <button type="button" className="me-row" onClick={openPremium}>
                <span className="me-row__label">Premium</span>
                <span className="me-row__value">{account.premium ? 'On' : 'Not on'}</span>
                <Icon name="chevronRight" size={24} strokeWidth={1.6} />
              </button>
            )}
            {account.isAdmin && (
              <button type="button" className="me-row" onClick={() => navigate({ name: 'admin' })}>
                <span className="me-row__label">Admin</span>
                <span className="me-row__value">People, Premium</span>
                <Icon name="chevronRight" size={24} strokeWidth={1.6} />
              </button>
            )}
            <button type="button" className="me-row" onClick={() => go('account')}>
              <span className="me-row__label">Account & Privacy</span>
              <span className="me-row__value me-row__value--clip">{account.email ?? 'Guest'}</span>
              <Icon name="chevronRight" size={24} strokeWidth={1.6} />
            </button>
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
              <span className={`me-row__label${confirmOut && account.isGuest ? ' is-danger' : ''}`}>
                {confirmOut ? (account.isGuest ? 'Tap again: a guest’s stuff is lost when signing out' : 'Tap again to sign out') : 'Sign Out'}
              </span>
            </button>
          </>
        ) : (
          <button type="button" className="me-row" onClick={() => setSigningIn(true)}>
            <span className="me-row__label">Sign In</span>
            <span className="me-row__detail">Save your library</span>
            <Icon name="chevronRight" size={24} strokeWidth={1.6} />
          </button>
        )}
      </nav>

      <p className="me-group">Help</p>
      <nav className="me-menu" aria-label="Help">
        <button type="button" className="me-row" onClick={openTour}>
          <span className="me-row__label">Take the Tour</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </button>
        <a className="me-row" href={`${import.meta.env.BASE_URL}privacy.html`}>
          <span className="me-row__label">Privacy Policy</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </a>
        <a className="me-row" href={`${import.meta.env.BASE_URL}terms.html`}>
          <span className="me-row__label">Terms of Use</span>
          <Icon name="chevronRight" size={24} strokeWidth={1.6} />
        </a>
      </nav>

      {account.session && (
        <button type="button" className="me-delete" onClick={() => setDeleting(true)}>
          Delete Account
        </button>
      )}
      <p className="me-version">Still Watching? · test build</p>

      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
      {deleting && <DeleteAccountSheet onClose={() => setDeleting(false)} />}
      {saving && <SaveAccountSheet onClose={() => setSaving(false)} />}
    </>
  );
}

function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const account = useAccount();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title="Delete your account?" onClose={onClose}>
      <div className="delete-acct">
        <p>This permanently removes:</p>
        <ul>
          <li>Your profile, username and picture</li>
          <li>Your shows, movies, ratings and lists</li>
          <li>Your friends, chats, picks and recommendations</li>
        </ul>
        <p className="delete-acct__warn">It can’t be undone.</p>
        <Button
          variant="primary"
          className="btn--danger"
          disabled={busy}
          onClick={async () => {
            if (!sure) return setSure(true);
            setBusy(true);
            const err = await account.deleteAccount();
            setBusy(false);
            if (err) return showToast(err);
            onClose();
            showToast('Your account was deleted');
            navigate({ name: 'home' }, { replace: true });
          }}
        >
          {busy ? 'Deleting…' : sure ? 'Tap again to delete for good' : 'Delete My Account'}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Keep My Account
        </Button>
      </div>
    </Sheet>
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
      {section === 'rewatches' && <RewatchHistory />}
      {section === 'insights' && <Insights />}
      {section === 'appearance' && <Appearance />}
      {section === 'import' && <Importer />}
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
      {section === 'alerts' && <NotifyToggles />}
      {section === 'settings' && <SettingsPage />}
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
            <button type="button" className="rated-row" {...titleHold(id)} onClick={() => navigate({ name: 'show', id })}>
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

/** Profile card into Rewatch History (Premium). */
function RewatchEntry() {
  const lib = useLibrary();
  const data = rewatchData(lib);
  const top = data.filter((d) => d.swing).sort((a, b) => Math.abs(b.swing!) - Math.abs(a.swing!))[0];
  const rounds = data.reduce((n, d) => n + lib.historyOf(d.id).length, 0);
  const sub = [rounds ? `${rounds} rewatch${rounds === 1 ? '' : 'es'}` : 'Rewatching now', top ? `biggest swing ${top.swing! > 0 ? '+' : '−'}${Math.abs(top.swing!).toFixed(1)}` : null].filter(Boolean).join(' · ');
  return (
    <button type="button" className="thought-add rate-more-entry rwh-entry" onClick={() => navigate({ name: 'me', id: 'rewatches' })}>
      <Icon name="rewatch" size={18} strokeWidth={2} />
      <span>
        <span className="rwh-entry__title">
          Rewatch History <PremiumTag />
        </span>
        <span className="t-caption">{sub}</span>
      </span>
      <Icon name="chevronRight" size={18} strokeWidth={2} />
    </button>
  );
}

/** Your latest ratings, titles and episodes together (one row per title: its newest rating). */
function recentRatings(lib: ReturnType<typeof useLibrary>): { id: string; ep?: string; rating: number }[] {
  type R = { id: string; ep?: string; rating: number; at: number };
  const out: R[] = [];
  // Ratings from before dates were kept count as oldest; episodes before titles (episode ratings are the newer feature).
  Object.keys(lib.ratings).forEach((id, i) => out.push({ id, rating: lib.ratings[id], at: lib.ratedAt[id] ? Date.parse(lib.ratedAt[id]) : -2e6 + i }));
  for (const [id, eps] of Object.entries(lib.episodeRatings))
    Object.keys(eps).forEach((ep, i) => {
      const at = lib.epRatedAt[`${id}|${ep}`];
      out.push({ id, ep, rating: eps[ep], at: at ? Date.parse(at) : -1e6 + i });
    });
  out.sort((a, b) => b.at - a.at);
  const seen = new Set<string>();
  return out.filter((r) => !seen.has(r.id) && seen.add(r.id));
}
