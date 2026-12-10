import { useState } from 'react';
import { openRateMore } from '../../components/RateMore';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { useFriends } from '../../state/friends';
import { useSwaps } from '../../state/swaps';
import { PickFriends } from '../Shared/PickFriends';

/** "Recommend" on a show or movie: pick friends, add a note if you like. */
export function RecommendSheet({ titleId, title, onClose }: { titleId: string; title: string; onClose: () => void }) {
  const me = useAccount().userId;
  const fr = useFriends();
  const swaps = useSwaps();
  const catalog = useCatalog();
  const lib = useLibrary();
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const already = new Set(swaps.recs.filter((r) => r.from === me && r.titleId === titleId).map((r) => r.to));
  const open = fr.friends.filter((f) => !already.has(f.id));
  const sentTo = fr.friends.filter((f) => already.has(f.id));

  if (!me || fr.friends.length === 0) {
    return (
      <Sheet title={`Recommend ${title}`} onClose={onClose}>
        <div className="shared-form__none">
          <p>{me ? 'Add a friend first, then you can send them things to watch.' : 'Sign in and add friends to send them recommendations.'}</p>
          <Button
            variant="secondary"
            onClick={() => {
              onClose();
              navigate(me ? { name: 'friends' } : { name: 'me', id: 'account' });
            }}
          >
            {me ? 'Go to Friends' : 'Sign In'}
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={`Recommend ${title}`} subtitle="It goes on your Swap List with them." onClose={onClose}>
      <div className="shared-form">
        {sentTo.length > 0 && (
          <p className="rec-sent">
            <Icon name="check" size={14} strokeWidth={3} /> Sent to {sentTo.map((f) => f.name.split(' ')[0]).join(', ')}
          </p>
        )}
        {open.length > 0 ? (
          <>
            <PickFriends people={open} picked={picked} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />
            <input
              className="text-input"
              placeholder="Add a note (optional)"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button
              variant="primary"
              disabled={!picked.length || busy}
              icon={<Icon name="send" size={18} />}
              onClick={async () => {
                setBusy(true);
                const err = await swaps.send(titleId, picked, note);
                setBusy(false);
                if (err) return showToast(err);
                const names = fr.friends.filter((f) => picked.includes(f.id)).map((f) => f.name.split(' ')[0]);
                // Recommending something you haven't rated? Offer to rate it while it's on your mind.
                const t = catalog.get(titleId);
                const p = parseTitleId(titleId);
                if (!lib.ratings[titleId] && t && p && (t.year ?? 9999) <= new Date().getFullYear())
                  showToast(`Sent to ${names.join(', ')}`, 4500, {
                    label: 'Rate It',
                    run: () =>
                      openRateMore({ seed: titleId, first: { kind: p.kind, tmdbId: p.tmdbId, title: t.title, year: t.year, overview: '', posterPath: t.artwork.posterPath, backdropPath: t.artwork.backdropPath, reason: 'You recommended this' } }),
                  });
                else showToast(`Sent to ${names.join(', ')}`);
                onClose();
              }}
            >
              {busy ? 'Sending…' : 'Send'}
            </Button>
          </>
        ) : (
          <p className="friends__empty" style={{ padding: 0 }}>
            You’ve already sent this to everyone.
          </p>
        )}
      </div>
    </Sheet>
  );
}
