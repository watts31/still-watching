import { titleHold } from '../../components/TitleActions';
import { Artwork } from '../../components/Artwork';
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
            <button key={r.id} type="button" className="rec-tile" {...titleHold(r.titleId, t?.title, t?.artwork.posterPath)} onClick={() => navigate({ name: 'show', id: r.titleId })}>
              <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" alt="" className="rec-tile__poster" />
              <span className="rec-tile__title">{t?.title ?? ' '}</span>
              <span className="rec-tile__from">from {nameOf(r.from)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
