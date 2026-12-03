import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import { describeSettings } from '../../lib/deck';
import { navigate } from '../../lib/router';
import { useAccount } from '../../state/account';
import { useCatalog } from '../../state/catalog';
import { rank, usePicks, type Pick } from '../../state/picks';

/** Where a pick stands, from your side. */
function status(p: Pick, me?: string) {
  const mine = me ? p.votes[me] ?? {} : {};
  const left = p.deck.filter((t) => mine[t] === undefined).length;
  const meDone = p.members.find((m) => m.person.id === me)?.done || left === 0;
  const top = rank(p)[0];
  if (top?.match && p.members.length > 1) return { text: 'It’s a match!', titleId: top.titleId, hot: true };
  if (!meDone) return { text: left === p.deck.length ? 'Your turn' : `${left} cards left`, hot: true };
  const waiting = p.members.filter((m) => !m.done && m.person.id !== me);
  if (waiting.length) return { text: `Waiting on ${waiting.map((m) => m.person.name.split(' ')[0]).join(' & ')}` };
  return { text: 'See the results', titleId: top && top.score > 0 ? top.titleId : undefined };
}

/** Home: start a Flick Pick, and jump back into picks in progress. */
export function PickOnHome() {
  const account = useAccount();
  const picks = usePicks();
  const { get } = useCatalog();
  const me = account.userId;
  // Picks from the last 2 days, plus older ones still waiting on you.
  const recent = picks.picks.filter((p) => Date.now() - Date.parse(p.createdAt) < 2 * 864e5 || status(p, me).hot).slice(0, 3);

  return (
    <section className="section pick-home" aria-labelledby="flick-pick">
      <div className="section__head">
        <h2 id="flick-pick" className="t-section-title">
          Flick Pick
        </h2>
      </div>
      {recent.map((p) => {
        const st = status(p, me);
        const others = p.members.filter((m) => m.person.id !== me);
        const winner = st.titleId ? get(st.titleId) : undefined;
        return (
          <button key={p.id} type="button" className={`pick-row${st.hot ? ' is-hot' : ''}`} onClick={() => navigate({ name: 'pick', id: p.id })}>
            {winner ? (
              <Artwork art={winner.artwork} kind="poster" size="w92" alt="" className="pick-row__poster" />
            ) : (
              <span className="pick-row__icon" aria-hidden="true">
                <Icon name="spark" size={20} />
              </span>
            )}
            <span className="pick-row__text">
              <span className="t-row-title">{others.length ? `With ${others.map((m) => m.person.name.split(' ')[0]).join(' & ')}` : 'Just you'}</span>
              <span className="t-caption">{describeSettings(p.settings)}</span>
            </span>
            <span className="pick-row__status">
              {others.slice(0, 2).map((m) => (
                <Avatar key={m.person.id} person={m.person} size={22} />
              ))}
              <span>{winner && st.text !== 'It’s a match!' ? winner.title : st.text}</span>
            </span>
          </button>
        );
      })}
      <button type="button" className="pick-start" onClick={() => navigate({ name: 'pickNew' })}>
        <span className="pick-start__icon" aria-hidden="true">
          <Icon name="spark" size={22} />
        </span>
        <span className="pick-start__text">
          <span className="pick-start__title">Can’t decide what to watch?</span>
          <span className="pick-start__body">Swipe a deck together. The app finds what you all want.</span>
        </span>
        <Icon name="chevronRight" size={18} />
      </button>
    </section>
  );
}
