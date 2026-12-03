import type { Friend, FriendActivity, Show } from '../data/types';
import { ago } from '../lib/progress';
import { Artwork } from './Artwork';
import { Avatar } from './Avatar';

interface FriendRowProps {
  item: FriendActivity;
  friend: Friend;
  show?: Show;
}

const verbs: Record<FriendActivity['kind'], string> = {
  rated: 'rated',
  added: 'updated',
  finished: 'finished',
  started: 'started',
};

/** One line of friend activity: who did what, to which show. */
export function FriendRow({ item, friend, show }: FriendRowProps) {
  const subject = show?.title ?? item.listName ?? '';
  return (
    <li className="friend-row">
      <Avatar person={friend} />
      <div className="friend-row__text">
        <p className="friend-row__line">
          <strong>{friend.name}</strong> {verbs[item.kind]} <strong>{subject}</strong>
        </p>
        <p className="t-caption">
          {item.detail} · {ago(item.hoursAgo)}
        </p>
      </div>
      {show && <Artwork art={show.artwork} kind="poster" className="friend-row__thumb" />}
    </li>
  );
}
