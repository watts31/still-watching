import type { Friend, FriendActivity, Show } from '../data/types';
import { ago } from '../lib/progress';
import { Artwork } from './Artwork';
import { Avatar } from './Avatar';

interface FriendRowProps {
  item: FriendActivity;
  friend: Friend;
  show?: Show;
  onOpen: () => void;
}

const verbs: Record<FriendActivity['kind'], string> = {
  rated: 'rated',
  added: 'updated',
  finished: 'finished',
  started: 'started',
};

/** One line of friend activity: who did what, to which show. */
export function FriendRow({ item, friend, show, onOpen }: FriendRowProps) {
  const subject = show?.title ?? item.listName ?? '';
  return (
    <li>
      <button type="button" className="friend-row" onClick={onOpen}>
      <Avatar person={friend} />
      <div className="friend-row__text">
        <span className="friend-row__line">
          <strong>{friend.name}</strong> {verbs[item.kind]} <strong>{subject}</strong>
        </span>
        <span className="t-caption">
          {item.detail} · {ago(item.hoursAgo)}
        </span>
      </div>
      {show && <Artwork art={show.artwork} kind="poster" size="w154" className="friend-row__thumb" />}
      </button>
    </li>
  );
}
