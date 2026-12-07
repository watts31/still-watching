import { useState, type ReactNode } from 'react';
import { Artwork } from '../../components/Artwork';
import { Sheet } from '../../components/Sheet';
import { useLongPress } from '../../lib/useLongPress';
import { showToast } from '../../lib/toast';
import { navigate } from '../../lib/router';
import { useCatalog } from '../../state/catalog';
import { useFriends } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { useSwaps } from '../../state/swaps';

/** Home: "Not sure what to watch?" — what friends recommended that you haven't started. */
export function RecsOnHome() {
  const swaps = useSwaps();
  const fr = useFriends();
  const lib = useLibrary();
  const { get } = useCatalog();
  const [held, setHeld] = useState<{ titleId: string; title: string; from: string } | null>(null);
  const seen = new Set<string>();
  const recs = swaps.forMe().filter((r) => {
    if (seen.has(r.titleId)) return false;
    seen.add(r.titleId);
    const started = (lib.watched[r.titleId]?.length ?? 0) > 0;
    return !started && !lib.ratings[r.titleId] && !lib.dropped.includes(r.titleId) && !lib.hiddenRecs.includes(r.titleId);
  });
  if (!recs.length) return null;
  const senders = [...new Set(recs.map((r) => r.from))];
  const nameOf = (id: string) => fr.friends.find((f) => f.id === id)?.name.split(' ')[0] ?? 'A friend';
  const one = senders.length === 1 ? nameOf(senders[0]) : undefined;

  return (
    <section className="section" aria-labelledby="friend-picks">
      <div className="section__head">
        <div>
          <h2 id="friend-picks" className="t-section-title">
            Not Sure What to Watch?
          </h2>
          <p className="section__sub">{one ? `Try ${one}’s suggestions` : 'Try what your friends suggested'}</p>
        </div>
        {one && (
          <button type="button" className="section__link" onClick={() => navigate({ name: 'swap', id: senders[0] })}>
            See all
          </button>
        )}
      </div>
      <div className="rail">
        {recs.slice(0, 15).map((r) => {
          const t = get(r.titleId);
          return (
            <RecTile key={r.id} onOpen={() => navigate({ name: 'show', id: r.titleId })} onHold={() => setHeld({ titleId: r.titleId, title: t?.title ?? 'this', from: nameOf(r.from) })}>
              <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" alt="" className="rec-tile__poster" />
              <span className="rec-tile__title">{t?.title ?? ' '}</span>
              <span className="rec-tile__from">from {nameOf(r.from)}</span>
            </RecTile>
          );
        })}
      </div>
      {held && (
        <Sheet title={held.title} subtitle={`Suggested by ${held.from}`} onClose={() => setHeld(null)}>
          <div className="me-menu">
            <button
              type="button"
              className="me-row"
              onClick={() => {
                lib.hideRec(held.titleId);
                setHeld(null);
                showToast('Hidden from Home. It’s still in your Swap List');
              }}
            >
              <span className="me-row__label">Hide from Home</span>
            </button>
          </div>
          <p className="t-caption" style={{ marginTop: 12 }}>{held.from} won’t be told.</p>
        </Sheet>
      )}
    </section>
  );
}

/** A suggestion: tap to open, press and hold to hide it from Home. */
function RecTile({ onOpen, onHold, children }: { onOpen: () => void; onHold: () => void; children: ReactNode }) {
  const { handlers, fired } = useLongPress(onHold);
  return (
    <button type="button" className="rec-tile" {...handlers} onClick={() => !fired.current && onOpen()}>
      {children}
    </button>
  );
}
