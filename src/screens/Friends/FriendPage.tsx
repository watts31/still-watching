import { titleHold } from '../../components/TitleActions';
import { PremiumTag } from '../../components/Premium';
import { useEffect, useMemo, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import type { Show } from '../../data/types';
import { fmtStars, toStars } from '../../lib/rating';
import { goBack, navigate } from '../../lib/router';
import { fmtHours, profileStats } from '../../lib/stats';
import { statusOf } from '../../lib/status';
import { showToast } from '../../lib/toast';
import { kindOf, parseTitleId, useCatalog } from '../../state/catalog';
import { useSwaps } from '../../state/swaps';
import { BlockSheet, ReportSheet } from './SafetySheets';
import { useFriends } from '../../state/friends';
import { useChat } from '../../state/chat';
import { Button } from '../../components/Button';
import type { LibraryApi, LibraryState } from '../../state/library';
import { FeedList } from './FeedList';
import { hidePhoto } from '../../lib/avatars';
import { supabase } from '../../lib/supabase';

/** Just enough of the library API for the stats math, over a friend's saved library. */
const asApi = (l: LibraryState) =>
  ({
    ...l,
    isDropped: (id: string) => l.dropped.includes(id),
    watchedSet: (id: string) => new Set(l.watched[id] ?? []),
  }) as unknown as LibraryApi;

/** A friend's profile: their stats, Top 10, what they're watching, and their latest activity. */
export function FriendPage({ id }: { id: string }) {
  const fr = useFriends();
  const { get, ensure } = useCatalog();
  const person = fr.person(id);
  const lib = fr.libraryOf(id);
  const [confirm, setConfirm] = useState(false);
  const [safety, setSafety] = useState<'report' | 'block' | null>(null);
  const chat = useChat();
  const [opening, setOpening] = useState(false);

  // Load the titles we're about to show.
  const ids = useMemo(() => (lib ? [...new Set([...lib.top, ...lib.recent.slice(0, 20), ...Object.keys(lib.watched)])] : []), [lib]);
  useEffect(() => {
    for (const t of ids) {
      const p = parseTitleId(t);
      if (p) ensure(p);
    }
  }, [ids, ensure]);

  if (!fr.ready) return <main className="screen friend-page" aria-busy="true" />;
  if (!person || !fr.friends.some((p) => p.id === id)) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">Not a friend yet</h1>
        <p>You can see someone’s profile once you’re friends.</p>
      </main>
    );
  }

  const stats = lib ? profileStats(asApi(lib), get) : undefined;
  const top = (lib?.top ?? []).map((t) => get(t)).filter((s): s is Show => Boolean(s));
  const watching = (lib?.recent ?? [])
    .filter((t) => kindOf(t) === 'tv' && (lib?.watched[t]?.length ?? 0) > 0 && !lib?.dropped.includes(t))
    .map((t) => get(t))
    .filter((s): s is Show => Boolean(s) && !(s!.loaded && statusOf(s, new Set(lib!.watched[s!.id]), false) === 'finished'))
    .slice(0, 12);
  const theirFeed = fr.feed.filter((a) => a.person.id === id).slice(0, 8);

  return (
    <main className="screen profile friend-page">
      <header className="list-detail__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
      </header>
      <section className="profile__head">
        <Avatar person={person} size={72} />
        <div className="profile__who">
          <h1 className="t-page-title">{person.name}</h1>
          {fr.isPremium(person.id) && <PremiumTag />}
          {person.username && <span className="profile__handle">@{person.username}</span>}
          <span className="t-caption">{lib?.bio || 'Friend'}</span>
        </div>
      </section>
      <div className="friend-page__actions">
        <Button
          variant="primary"
          grow
          disabled={opening}
          icon={<Icon name="chat" size={18} />}
          onClick={async () => {
            setOpening(true);
            const res = await chat.openDirect(id);
            setOpening(false);
            if (res.id) navigate({ name: 'chat', id: res.id });
            else showToast(res.error ?? 'Couldn’t open the chat');
          }}
        >
          Message
        </Button>
      </div>

      {stats && (
        <section className="profile__stats" aria-label={`${person.name}’s stats`}>
          {[
            { value: fmtHours(stats.minutes), label: 'Hours watched' },
            { value: stats.episodes.toLocaleString(), label: 'Episodes' },
            { value: stats.movies.toLocaleString(), label: 'Movies' },
            { value: stats.ratingTotal.toLocaleString(), label: 'Rated' },
          ].map((t) => (
            <div key={t.label} className="stat-tile">
              <span className="stat-tile__value">{t.value}</span>
              <span className="stat-tile__label">{t.label}</span>
            </div>
          ))}
        </section>
      )}

      <FriendSwap friendId={id} />

      {top.length > 0 && (
        <section className="profile__section top10" aria-labelledby="their-top">
          <div className="profile__section-head">
            <h2 id="their-top" className="t-section-title">
              Their Top 10
            </h2>
          </div>
          <ol className="top10__rail">
            {top.map((t, i) => (
              <li key={t.id} className="top10__item">
                <button type="button" className="top10__open" {...titleHold(t.id)} onClick={() => navigate({ name: 'show', id: t.id })} aria-label={`${i + 1}. ${t.title}`}>
                  <span className="top10__rank" aria-hidden="true">
                    {i + 1}
                  </span>
                  <Artwork art={t.artwork} kind="poster" size="w342" alt="" className="top10__poster" />
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {watching.length > 0 && (
        <section className="profile__section" aria-labelledby="their-watching">
          <div className="profile__section-head">
            <h2 id="their-watching" className="t-section-title">
              Watching
            </h2>
          </div>
          <ul className="friend-rail">
            {watching.map((s) => {
              const mine = lib?.ratings[s.id];
              return (
                <li key={s.id}>
                  <button type="button" className="friend-rail__item" {...titleHold(s.id)} onClick={() => navigate({ name: 'show', id: s.id })}>
                    <Artwork art={s.artwork} kind="poster" size="w342" alt="" />
                    <span className="friend-rail__title">{s.title}</span>
                    <span className="t-caption">{mine ? `★ ${fmtStars(toStars(mine))}` : `${lib?.watched[s.id]?.length ?? 0} episodes`}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {theirFeed.length > 0 && (
        <section className="profile__section" aria-labelledby="their-activity">
          <div className="profile__section-head">
            <h2 id="their-activity" className="t-section-title">
              Recent
            </h2>
          </div>
          <FeedList items={theirFeed} hideName />
        </section>
      )}

      <section className="profile__account">
        <button
          type="button"
          className="sheet__text-btn is-danger"
          onClick={async () => {
            if (!confirm) return setConfirm(true);
            const err = await fr.remove(id);
            if (err) return showToast(err);
            showToast(`Removed ${person.name}`);
            navigate({ name: 'friends' }, { replace: true });
          }}
        >
          {confirm ? 'Tap again to remove friend' : 'Remove Friend'}
        </button>
        <div className="profile__safety">
          <button type="button" className="section__link" onClick={() => setSafety('report')}>
            Report
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" className="section__link is-danger" onClick={() => setSafety('block')}>
            Block
          </button>
        </div>
        {lib?.avatar?.kind === 'photo' && (
          <button
            type="button"
            className="section__link"
            onClick={async () => {
              if (!window.confirm(`Report ${person.name}’s photo? It’ll be hidden for you right away.`)) return;
              await supabase.from('reports').insert({ reported_user: id, what: 'photo' });
              hidePhoto(id);
              showToast('Thanks. The photo is hidden for you, and we’ll take a look');
            }}
          >
            Report photo
          </button>
        )}
      </section>
      {safety === 'report' && <ReportSheet person={person} onClose={() => setSafety(null)} />}
      {safety === 'block' && <BlockSheet person={person} onClose={() => setSafety(null)} />}
    </main>
  );
}

/** "Jess recommends": their suggestions for you, and a way into your Swap List. */
function FriendSwap({ friendId }: { friendId: string }) {
  const swaps = useSwaps();
  const fr = useFriends();
  const { get } = useCatalog();
  const first = fr.friends.find((f) => f.id === friendId)?.name.split(' ')[0] ?? 'They';
  const recs = swaps.forMe(friendId);
  const sent = swaps.fromMe(friendId).length;
  return (
    <section className="profile__section" aria-labelledby="their-recs">
      <div className="profile__section-head">
        <h2 id="their-recs" className="t-section-title">
          {recs.length ? `${first} Recommends` : 'Swap List'}
        </h2>
        <button type="button" className="section__link" onClick={() => navigate({ name: 'swap', id: friendId })}>
          {recs.length ? 'See all' : 'Open'}
        </button>
      </div>
      {recs.length ? (
        <div className="rail">
          {recs.slice(0, 12).map((r) => {
            const t = get(r.titleId);
            return (
              <button key={r.id} type="button" className="rec-tile" {...titleHold(r.titleId)} onClick={() => navigate({ name: 'show', id: r.titleId })}>
                <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" alt="" className="rec-tile__poster" />
                <span className="rec-tile__title">{t?.title ?? ' '}</span>
                {r.note && <span className="rec-tile__from">“{r.note}”</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <button type="button" className="thread-start swap-start" onClick={() => navigate({ name: 'swap', id: friendId })}>
          <Icon name="send" size={18} />
          {sent ? `You’ve sent ${first} ${sent}. Nothing back yet.` : `Recommend something to ${first}`}
        </button>
      )}
    </section>
  );
}
