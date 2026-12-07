import { useEffect, useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { buildDeck, moods, type Mood, type PickKind, type PickSettings } from '../../lib/deck';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { parseTitleId, useCatalog } from '../../state/catalog';
import { useFriends } from '../../state/friends';
import { useLibrary } from '../../state/library';
import { usePicks } from '../../state/picks';
import { useSharedLists } from '../../state/sharedLists';
import { SignInSheet } from '../Profile/SignInSheet';

/** Set up a Flick Pick: who's in, what kind, the mood, rewatches, time. Then deal the cards. */
export function NewPick() {
  const account = useAccount();
  const fr = useFriends();
  const lib = useLibrary();
  const shared = useSharedLists();
  const picks = usePicks();
  const { get, ensure } = useCatalog();
  const [who, setWho] = useState<string[]>([]);
  const [kind, setKind] = useState<PickKind>(lib.focus === 'tv' ? 'tv' : 'movie');
  const [mood, setMood] = useState<Mood[]>([]);
  const [rewatch, setRewatch] = useState(false);
  const [short, setShort] = useState(false);
  const [dealing, setDealing] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const libraries = useMemo(() => [lib.data, ...who.map((id) => fr.libraryOf(id)).filter((l): l is NonNullable<typeof l> => Boolean(l))], [lib.data, who, fr]);
  // Shared lists that everyone picked is on.
  const sharedTitles = useMemo(
    () => shared.lists.filter((l) => who.every((id) => l.members.some((m) => m.id === id))).flatMap((l) => l.items.map((i) => i.titleId)),
    [shared.lists, who],
  );

  // Start loading details for everyone's watchlists now, so the mood and time answers can be checked.
  useEffect(() => {
    for (const l of libraries)
      for (const id of l.shows) {
        const p = parseTitleId(id);
        if (p) ensure(p);
      }
  }, [libraries, ensure]);

  if (account.session === null) {
    return (
      <main className="screen pick-new">
        <PickBar />
        <section className="friends-hero">
          <span className="friends-hero__icon" aria-hidden="true">
            <Icon name="spark" size={30} />
          </span>
          <h2>Flick Pick</h2>
          <p>Can’t decide what to watch? Everyone swipes the same cards, and the app finds what you all want.</p>
          <Button variant="primary" onClick={() => setSigningIn(true)}>
            Sign In to Start
          </Button>
        </section>
        {signingIn && <SignInSheet onClose={() => setSigningIn(false)} />}
      </main>
    );
  }

  const deal = async () => {
    setDealing(true);
    const settings: PickSettings = { kind, moods: mood, rewatch, short };
    const deck = await buildDeck({ settings, libraries, sharedTitles, get, seed: (r) => ensure({ kind: r.kind, tmdbId: r.tmdbId, title: r.title, posterPath: r.posterPath, backdropPath: r.backdropPath }) });
    if (deck.length < 3) {
      setDealing(false);
      return showToast('Not enough titles fit those answers. Try another mood or “No limit.”');
    }
    settings.cards = Object.fromEntries(deck.map((id) => [id, { t: get(id)?.title || undefined, p: get(id)?.artwork.posterPath }]));
    const res = await picks.create(settings, deck, who);
    setDealing(false);
    if (res.error || !res.id) return showToast(res.error ?? 'Couldn’t start the pick');
    navigate({ name: 'pick', id: res.id }, { replace: true });
  };

  const seg = <T extends string | boolean>(value: T, options: [T, string][], set: (v: T) => void, label: string) => (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} type="button" role="radio" aria-checked={value === v} className={value === v ? 'is-on' : undefined} onClick={() => set(v)}>
          {text}
        </button>
      ))}
    </div>
  );

  return (
    <main className="screen pick-new">
      <PickBar />
      <header className="pick-new__head">
        <h1 className="t-page-title">Flick Pick</h1>
        <p>A few quick taps, then everyone swipes the same cards.</p>
      </header>

      <section className="pick-q">
        <h2 className="pick-q__title">Who’s watching?</h2>
        <div className="who-chips">
          <span className="who-chip is-on is-me">
            <Avatar person={{ id: 'me', name: 'You', initials: 'Y', avatarColor: 'var(--avatar-3)' }} size={28} />
            You
          </span>
          {fr.friends.map((f) => {
            const on = who.includes(f.id);
            return (
              <button key={f.id} type="button" className={`who-chip${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => setWho((w) => (on ? w.filter((x) => x !== f.id) : [...w, f.id]))}>
                <Avatar person={f} size={28} />
                {f.name.split(' ')[0]}
                {on && <Icon name="check" size={14} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
        {fr.friends.length === 0 && <p className="pick-q__hint">Just you for now. Add friends to pick together.</p>}
      </section>

      <section className="pick-q">
        <h2 className="pick-q__title">Movies or shows?</h2>
        {seg<PickKind>(kind, [['movie', 'Movies'], ['tv', 'Shows'], ['both', 'Both']], setKind, 'Movies or shows')}
      </section>

      <section className="pick-q">
        <h2 className="pick-q__title">
          What’s the mood? <span className="pick-q__sub">Pick up to 2</span>
        </h2>
        <div className="mood-grid">
          {moods.map((m) => {
            const on = mood.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                className={`mood${on ? ' is-on' : ''}`}
                aria-pressed={on}
                onClick={() => setMood((ms) => (on ? ms.filter((x) => x !== m.id) : [...ms.slice(-1), m.id]))}
              >
                <span className="mood__emoji" aria-hidden="true">
                  {m.emoji}
                </span>
                {m.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="pick-q">
        <h2 className="pick-q__title">Up for a rewatch?</h2>
        {seg<boolean>(rewatch, [[false, 'Something new'], [true, 'Rewatches welcome']], setRewatch, 'Rewatches')}
        <p className="pick-q__hint">{rewatch ? 'Favorites any of you rated ★4 or higher can show up.' : 'Skips anything any of you has already watched.'}</p>
      </section>

      <section className="pick-q">
        <h2 className="pick-q__title">How much time?</h2>
        {seg<boolean>(short, [[true, 'Something short'], [false, 'No limit']], setShort, 'Time')}
      </section>

      <div className="pick-new__go">
        <Button variant="primary" grow disabled={dealing} onClick={deal} icon={<Icon name="spark" size={18} />}>
          {dealing ? 'Shuffling the deck…' : 'Deal the Cards'}
        </Button>
      </div>
    </main>
  );
}

function PickBar() {
  return (
    <header className="list-detail__bar">
      <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
        <Icon name="chevronLeft" size={24} strokeWidth={2} />
      </button>
    </header>
  );
}
