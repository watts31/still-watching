import { useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { describeSettings } from '../../lib/deck';
import { navigate } from '../../lib/router';
import { useAccount } from '../../state/account';
import { useCatalog } from '../../state/catalog';
import { rank, usePicks, type Pick } from '../../state/picks';

/** Where a pick stands, from your side. `hot` = it needs you (or there's news). */
export function pickStatus(p: Pick, me?: string) {
  const mine = me ? p.votes[me] ?? {} : {};
  const left = p.deck.filter((t) => mine[t] === undefined).length;
  const meDone = p.members.find((m) => m.person.id === me)?.done || left === 0;
  const top = rank(p)[0];
  if (top?.match && p.members.length > 1) return { text: 'It’s a match!', titleId: top.titleId, hot: true, done: true };
  if (!meDone) return { text: left === p.deck.length ? 'Your turn' : `Your turn · ${left} left`, hot: true, done: false };
  const waiting = p.members.filter((m) => !m.done && m.person.id !== me);
  if (waiting.length) return { text: `Waiting on ${waiting.map((m) => m.person.name.split(' ')[0]).join(' & ')}`, hot: false, done: false };
  return { text: 'See the results', titleId: top && top.score > 0 ? top.titleId : undefined, hot: false, done: true };
}

// Picks you've cleared off Home (they stay in the Flick Pick sheet).
const HIDDEN_KEY = 'still-watching.hiddenPicks';
const readHidden = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]');
  } catch {
    return [];
  }
};
function useHiddenPicks() {
  const [hidden, setHidden] = useState<string[]>(readHidden);
  const hide = (id: string) => {
    const next = [...new Set([...hidden, id])].slice(-100);
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
    } catch {
      /* private mode: hide for this visit only */
    }
  };
  return { hidden, hide };
}

const withWhom = (p: Pick, me?: string) => {
  const others = p.members.filter((m) => m.person.id !== me);
  return others.length ? `With ${others.map((m) => m.person.name.split(' ')[0]).join(' & ')}` : 'Just you';
};

function PickCard({ p, onHide }: { p: Pick; onHide: () => void }) {
  const me = useAccount().userId;
  const { get } = useCatalog();
  const st = pickStatus(p, me);
  const winner = st.titleId ? get(st.titleId) : undefined;
  return (
    <div className={`hpick${st.hot ? ' is-hot' : ''}`}>
      <button type="button" className="hpick__main" onClick={() => navigate({ name: 'pick', id: p.id })}>
        {winner && <Artwork art={winner.artwork} kind="poster" size="w92" alt="" className="hpick__poster" />}
        <span className="hpick__text">
          <span className="hpick__who">{withWhom(p, me)}</span>
          <span className="hpick__status">{winner && st.done ? `${st.text === 'It’s a match!' ? 'Match' : 'Top pick'}: ${winner.title}` : st.text}</span>
        </span>
      </button>
      <button type="button" className="hpick__x" aria-label="Hide from Home" onClick={onHide}>
        <Icon name="close" size={14} strokeWidth={2.4} />
      </button>
    </div>
  );
}

/** Home: the Flick Pick section — your picks in progress, or one slim line to start one. */
export function PickOnHome() {
  const me = useAccount().userId;
  const picks = usePicks();
  const { hidden, hide } = useHiddenPicks();
  const [sheet, setSheet] = useState(false);
  const DAY = 864e5;
  const shown = picks.picks
    .filter((p) => !hidden.includes(p.id))
    .filter((p) => {
      const st = pickStatus(p, me);
      return !st.done || st.hot || Date.now() - Date.parse(p.createdAt) < DAY;
    })
    .sort((a, b) => Number(pickStatus(b, me).hot) - Number(pickStatus(a, me).hot));

  return (
    <section className="section" aria-labelledby="flick-picks">
      <div className="section__head">
        <h2 id="flick-picks" className="t-section-title">
          Flick Pick
        </h2>
        <button type="button" className="section__link" onClick={() => setSheet(true)}>
          {shown.length ? 'Start' : picks.picks.length ? 'Recent' : 'Start'}
        </button>
      </div>
      {shown.length ? (
        <div className="hpicks">
          {shown.map((p) => (
            <PickCard key={p.id} p={p} onHide={() => hide(p.id)} />
          ))}
        </div>
      ) : (
        <button type="button" className="pick-invite" onClick={() => setSheet(true)}>
          <span className="pick-invite__icon" aria-hidden="true">
            <Icon name="spark" size={18} strokeWidth={2.2} />
          </span>
          <span className="pick-invite__text">
            <b>Can’t decide what to watch?</b>
            <span>Swipe through picks with friends</span>
          </span>
          <Icon name="chevronRight" size={18} />
        </button>
      )}
      {sheet && <FlickPickSheet onClose={() => setSheet(false)} />}
    </section>
  );
}

/** Start a new pick, or open one from the last two weeks. */
export function FlickPickSheet({ onClose }: { onClose: () => void }) {
  const me = useAccount().userId;
  const picks = usePicks();
  const { get } = useCatalog();
  return (
    <Sheet title="Flick Pick" subtitle="Swipe a deck together and find what you all want to watch." onClose={onClose}>
      <Button
        variant="primary"
        icon={<Icon name="spark" size={18} />}
        onClick={() => {
          onClose();
          navigate({ name: 'pickNew' });
        }}
      >
        Start a Flick Pick
      </Button>
      {picks.picks.length > 0 && (
        <>
          <p className="pick-past__label">Recent picks</p>
          <ul className="pick-past">
            {picks.picks.map((p) => {
              const st = pickStatus(p, me);
              const winner = st.titleId ? get(st.titleId) : undefined;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    className="pick-past__row"
                    onClick={() => {
                      onClose();
                      navigate({ name: 'pick', id: p.id });
                    }}
                  >
                    {winner ? (
                      <Artwork art={winner.artwork} kind="poster" size="w92" alt="" className="hpick__poster" />
                    ) : (
                      <span className="pick-past__icon" aria-hidden="true">
                        <Icon name="spark" size={18} />
                      </span>
                    )}
                    <span className="hpick__text">
                      <span className="hpick__who">{withWhom(p, me)}</span>
                      <span className="t-caption">
                        {winner && st.done ? winner.title : st.text} · {describeSettings(p.settings)}
                      </span>
                    </span>
                    <span className="pick-past__avatars">
                      {p.members
                        .filter((m) => m.person.id !== me)
                        .slice(0, 2)
                        .map((m) => (
                          <Avatar key={m.person.id} person={m.person} size={22} />
                        ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}
