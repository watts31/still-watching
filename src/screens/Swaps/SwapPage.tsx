import { useEffect, useState, type ReactNode } from 'react';
import { useLongPress } from '../../lib/useLongPress';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useCatalog } from '../../state/catalog';
import { useFriends } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { useSwaps, type Rec } from '../../state/swaps';
import { since } from '../Chat/chatUtils';
import { TitlePickSheet } from '../Chat/ChatGroupPage';
import { recStatus } from './swapUtils';

/** One friend's Swap List: what they suggested for you, and what you suggested for them. */
export function SwapPage({ friendId }: { friendId: string }) {
  const me = useAccount().userId;
  const fr = useFriends();
  const swaps = useSwaps();
  const lib = useLibrary();
  const { get } = useCatalog();
  const friend = fr.friends.find((f) => f.id === friendId);
  const forMe = swaps.forMe(friendId);
  const fromMe = swaps.fromMe(friendId);
  const [tab, setTab] = useState<'me' | 'them'>(forMe.length || !fromMe.length ? 'me' : 'them');
  const [picking, setPicking] = useState(false);
  const first = friend?.name.split(' ')[0] ?? 'them';
  // Check again each time the page opens (e.g. right after the Supabase setup was run).
  useEffect(() => {
    swaps.refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me || !friend) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">Swap List</h1>
        <p>{me ? 'You can swap recommendations once you’re friends.' : 'Sign in to swap recommendations with friends.'}</p>
      </main>
    );
  }

  const rows = tab === 'me' ? forMe : fromMe;
  const theirLib = fr.libraryOf(friendId);

  const Row = ({ r }: { r: Rec }) => {
    const t = get(r.titleId);
    const st = tab === 'me' ? recStatus(lib, r.titleId, t) : recStatus(theirLib, r.titleId, t);
    const inMine = lib.shows.includes(r.titleId) || (lib.watched[r.titleId]?.length ?? 0) > 0;
    return (
      <li className="swap-row">
        <HoldMain
          onOpen={() => navigate({ name: 'show', id: r.titleId })}
          onHold={() => {
            if (tab !== 'me') return;
            const hidden = lib.hiddenRecs.includes(r.titleId);
            lib.hideRec(r.titleId, !hidden);
            showToast(hidden ? 'Back on Home' : 'Hidden from Home');
          }}
        >
          <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" alt="" className="swap-row__poster" />
          <span className="swap-row__text">
            <span className="t-row-title">{t?.title ?? ' '}</span>
            {r.note && <span className="swap-row__note">“{r.note}”</span>}
            <span className={`swap-row__status is-${st.tone}`}>
              {tab === 'them' ? `${first}: ` : ''}
              {st.text}
            </span>
            <span className="t-caption">
              {since(r.at)}
              {tab === 'me' && lib.hiddenRecs.includes(r.titleId) ? ' · Hidden from Home' : ''}
            </span>
          </span>
        </HoldMain>
        {tab === 'me' && !inMine ? (
          <button
            type="button"
            className="swap-row__act"
            aria-label={`Add ${t?.title ?? 'it'} to Want to Watch`}
            onClick={() => {
              lib.addShow(r.titleId);
              showToast('Added to Want to Watch');
            }}
          >
            <Icon name="plus" size={18} strokeWidth={2.2} />
          </button>
        ) : tab === 'them' ? (
          <button
            type="button"
            className="swap-row__act is-quiet"
            aria-label="Take back this recommendation"
            onClick={async () => {
              const err = await swaps.remove(r.id);
              if (err) showToast(err);
            }}
          >
            <Icon name="close" size={16} strokeWidth={2.2} />
          </button>
        ) : null}
      </li>
    );
  };

  return (
    <main className="screen swap-page">
      <header className="chat-group__head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <span className="chat-group__who">
          <Avatar person={friend} size={32} />
          <span className="chat-head__name">Swap with {first}</span>
        </span>
      </header>

      {!swaps.available && (
        <p className="home__notice">
          Swap Lists can’t load yet.{swaps.problem ? ` Supabase says: “${swaps.problem}”` : ''}
        </p>
      )}

      <div className="swap-tabs" role="tablist" aria-label="Whose picks">
        <button type="button" role="tab" aria-selected={tab === 'me'} className={`swap-tab${tab === 'me' ? ' is-on' : ''}`} onClick={() => setTab('me')}>
          For You <span className="swap-tab__n">{forMe.length}</span>
          <span className="swap-tab__sub">from {first}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'them'} className={`swap-tab${tab === 'them' ? ' is-on' : ''}`} onClick={() => setTab('them')}>
          For {first} <span className="swap-tab__n">{fromMe.length}</span>
          <span className="swap-tab__sub">from you</span>
        </button>
      </div>

      {rows.length ? (
        <ul className="swap-list">
          {rows.map((r) => (
            <Row key={r.id} r={r} />
          ))}
        </ul>
      ) : (
        <p className="friends__empty">
          {tab === 'me' ? `Nothing from ${first} yet. Ask them what you should watch!` : `Send ${first} something you think they’d love.`}
        </p>
      )}

      <button type="button" className="thread-start" onClick={() => setPicking(true)}>
        <Icon name="send" size={18} /> Recommend something to {first}
      </button>

      {picking && (
        <TitlePickSheet
          subtitle={`It goes on ${first}’s side of your Swap List.`}
          onClose={() => setPicking(false)}
          onPick={async (titleId) => {
            setPicking(false);
            const err = await swaps.send(titleId, [friendId]);
            if (err) return showToast(err);
            setTab('them');
            showToast(`Sent to ${first}`);
          }}
        />
      )}
    </main>
  );
}

/** A suggestion row: tap to open; press and hold (on For You) to hide it from Home or bring it back. */
function HoldMain({ onOpen, onHold, children }: { onOpen: () => void; onHold: () => void; children: ReactNode }) {
  const { handlers, fired } = useLongPress(onHold);
  return (
    <button type="button" className="swap-row__main" {...handlers} onClick={() => !fired.current && onOpen()}>
      {children}
    </button>
  );
}
