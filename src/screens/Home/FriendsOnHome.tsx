import { titleHold } from '../../components/TitleActions';
import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { navigate } from '../../lib/router';
import { useAccount } from '../../state/account';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { fmtStars, toStars } from '../../lib/rating';
import { parseTitleId, useCatalog } from '../../state/catalog';
import type { ActivityItem } from '../../state/friends';
import { since } from '../Chat/chatUtils';
import { useFriends } from '../../state/friends';
import { FeedList, relevantToMe } from '../Friends/FeedList';
import { useLibrary } from '../../state/library';
import { shareInvite } from '../Friends/Friends';
import { SignInSheet } from '../Profile/SignInSheet';

/** Home's Friends section: what friends are watching, or how to get friends here. */
export function FriendsOnHome() {
  const account = useAccount();
  const fr = useFriends();
  const [signingIn, setSigningIn] = useState(false);
  const lib = useLibrary();
  const entries = groupFeed(fr.feed.filter((a) => relevantToMe(a, lib)).slice(0, 30)).slice(0, 4);

  return (
    <section className="section" aria-labelledby="friends-feed">
      <div className="section__head">
        <h2 id="friends-feed" className="t-section-title">
          From Friends
        </h2>
        {account.session && (
          <button type="button" className="section__link" onClick={() => navigate({ name: 'friends' })}>
            {fr.incoming.length ? `${fr.incoming.length} request${fr.incoming.length === 1 ? '' : 's'}` : 'See all'}
          </button>
        )}
      </div>
      {account.session === null ? (
        <div className="home-cta">
          <p>Sign in to see what your friends are watching and how they rate it.</p>
          <Button variant="secondary" onClick={() => setSigningIn(true)}>
            Sign In
          </Button>
        </div>
      ) : !fr.ready ? null : entries.length > 0 ? (
        <div className="feed-entries">
          {entries.map((e) => (e.length >= 3 ? <FeedGroup key={e[0].id} items={e} /> : <FeedList key={e[0].id} items={e} />))}
        </div>
      ) : (
        <div className="home-cta">
          <p>{fr.friends.length ? 'When friends rate or finish something, it shows up here.' : 'Invite friends to see what they’re watching.'}</p>
          {!fr.friends.length && (
            <Button variant="secondary" onClick={() => shareInvite(fr.inviteLink)}>
              Share Invite Link
            </Button>
          )}
        </div>
      )}
      {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
    </section>
  );
}

/**
 * Bunch up runs of the same thing by the same friend (Kyle rating six movies in one sitting) so one
 * busy friend doesn't fill the whole section. Runs within 12 hours of each other count as one.
 */
function groupFeed(items: ActivityItem[]): ActivityItem[][] {
  const out: ActivityItem[][] = [];
  for (const a of items) {
    const last = out[out.length - 1];
    const prev = last?.[last.length - 1];
    if (prev && a.kind !== 'thought' && prev.person.id === a.person.id && prev.kind === a.kind && Math.abs(Date.parse(prev.at) - Date.parse(a.at)) < 12 * 36e5) last.push(a);
    else out.push([a]);
  }
  return out;
}

const groupVerb: Record<string, string> = { rated: 'rated', finished: 'finished', started: 'started', added: 'added', top10: 'added to their Top 10', rewatched: 'rewatched' };

/** "Kyle Cole rated 6 titles", with a row of posters and their stars. */
function FeedGroup({ items }: { items: ActivityItem[] }) {
  const { get, ensure } = useCatalog();
  useEffect(() => {
    for (const a of items) {
      const p = parseTitleId(a.titleId);
      if (p) ensure(p);
    }
  }, [items, ensure]);
  const who = items[0].person;
  const movies = items.every((a) => a.titleId.startsWith('movie-'));
  const shows = items.every((a) => a.titleId.startsWith('tv-'));
  const noun = movies ? 'movies' : shows ? 'shows' : 'titles';
  return (
    <div className="feed-group">
      <button type="button" className="friend-row feed-group__head" onClick={() => navigate({ name: 'friend', id: who.id })}>
        <Avatar person={who} />
        <span className="friend-row__text">
          <span className="friend-row__line">
            <strong>{who.name}</strong> {groupVerb[items[0].kind] ?? 'watched'} {items.length} {noun}
          </span>
          <span className="t-caption">{since(items[0].at) === 'now' ? 'just now' : `${since(items[0].at)} ago`}</span>
        </span>
      </button>
      <div className="feed-group__posters">
        {items.map((a) => {
          const t = get(a.titleId);
          return (
            <button key={a.id} type="button" className="feed-group__item" {...titleHold(a.titleId)} onClick={() => navigate({ name: 'show', id: a.titleId })} aria-label={t?.title ?? a.title}>
              <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" alt="" className="feed-group__poster" />
              {(a.kind === 'rated' || a.kind === 'rewatched') && a.rating ? (
                <span className="feed-group__stars">
                  {a.kind === 'rewatched' && a.prevRating ? `${fmtStars(toStars(a.prevRating))}→` : '★ '}
                  {fmtStars(toStars(a.rating))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
