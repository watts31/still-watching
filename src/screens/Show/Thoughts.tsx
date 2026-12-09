import { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import { ThoughtSheet } from '../../components/ThoughtSheet';
import { ThoughtText } from '../../components/ThoughtText';
import { MOVIE_KEY, type Show } from '../../data/types';
import { epLabelFromKey } from '../../lib/progress';
import { navigate } from '../../lib/router';
import { since } from '../Chat/chatUtils';
import { useFriends } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { useThoughts } from '../../state/thoughts';

const ago = (iso: string) => (since(iso) === 'now' ? 'just now' : `${since(iso)} ago`);

/** Your thoughts on a title (private by default), plus what friends shared about it. */
export function Thoughts({ show }: { show: Show }) {
  const thoughts = useThoughts();
  const fr = useFriends();
  const lib = useLibrary();
  const [editing, setEditing] = useState(false);
  const mine = thoughts.get(show.id);
  const myEpisodes = thoughts.allFor(show.id).filter((t) => t.ep).length;
  const theirs = fr.thoughtsFor(show.id);
  const watched = lib.watchedSet(show.id);
  const seen = (ep: string) => (ep ? watched.has(ep) : watched.has(MOVIE_KEY) || Boolean(lib.ratings[show.id]));

  return (
    <section className="show__section thoughts" aria-labelledby="thoughts-head">
      <h2 id="thoughts-head" className="t-section-title">
        Thoughts
      </h2>
      {mine ? (
        <button type="button" className="thought-card is-mine" onClick={() => setEditing(true)}>
          <span className="thought-card__who">
            <strong>You</strong>
            <span className="t-caption thought-card__vis">
              <Icon name={mine.visibility === 'friends' ? 'friends' : 'lock'} size={13} strokeWidth={2.2} />
              {mine.visibility === 'friends' ? 'Friends' : 'Only me'} · {ago(mine.at)}
            </span>
            <Icon name="compose" size={16} strokeWidth={2} />
          </span>
          <span className="thought-card__body">{mine.body}</span>
        </button>
      ) : (
        <button type="button" className="thought-add" onClick={() => setEditing(true)}>
          <Icon name="compose" size={18} strokeWidth={2} />
          <span>
            Add your thoughts
            <span className="t-caption">Private unless you share them</span>
          </span>
        </button>
      )}
      {myEpisodes > 0 && <p className="t-caption thoughts__eps">You have thoughts on {myEpisodes === 1 ? '1 episode' : `${myEpisodes} episodes`}. Open an episode to see them.</p>}

      {theirs.length > 0 && (
        <ul className="thoughts__friends">
          {theirs.slice(0, 12).map((t) => (
            <li key={`${t.person.id}-${t.ep}`} className="thought-card">
              <button type="button" className="thought-card__who" onClick={() => navigate({ name: 'friend', id: t.person.id })}>
                <Avatar person={t.person} />
                <strong>{t.person.name}</strong>
                <span className="t-caption">
                  {t.ep ? `${epLabelFromKey(t.ep)} · ` : ''}
                  {ago(t.at)}
                </span>
              </button>
              <ThoughtText body={t.body} spoiler={t.spoiler} seen={seen(t.ep)} />
            </li>
          ))}
        </ul>
      )}

      {editing && <ThoughtSheet titleId={show.id} title={show.title} onClose={() => setEditing(false)} />}
    </section>
  );
}
