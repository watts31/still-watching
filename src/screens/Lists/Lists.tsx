import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Artwork } from '../../components/Artwork';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { epLabel, nextEpisode } from '../../lib/progress';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { countTitles, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { useSharedLists } from '../../state/sharedLists';
import { useFriends } from '../../state/friends';
import { useSwaps } from '../../state/swaps';
import { since } from '../Chat/chatUtils';
import { NewSharedListSheet } from '../Shared/NewSharedListSheet';
import { ListMosaic } from './ListMosaic';
import { NewListSheet } from './NewListSheet';
import { SMART, useAllLists, type ListContents } from './useListContents';

const open = (id: string) => navigate({ name: 'list', id });

/** Hold a finger on something for half a second (without scrolling) to get its menu. */
function useLongPress(onLong: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const fired = useRef(false);
  const start = useRef({ x: 0, y: 0 });
  const cancel = () => clearTimeout(timer.current);
  return {
    fired,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        fired.current = false;
        start.current = { x: e.clientX, y: e.clientY };
        timer.current = setTimeout(() => {
          fired.current = true;
          navigator.vibrate?.(12);
          onLong();
        }, 480);
      },
      onPointerMove: (e: PointerEvent) => {
        if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
    },
  };
}

/** The Lists tab: what you're watching up top, your lists as covers, shared lists, and lists made for you. */
export function Lists() {
  const lib = useLibrary();
  const account = useAccount();
  const shared = useSharedLists();
  const { get } = useCatalog();
  const { builtIn, custom, smart } = useAllLists();
  const [creating, setCreating] = useState<'menu' | 'list' | 'shared' | null>(null);
  const [actions, setActions] = useState<ListContents | null>(null);

  const by = (id: string) => builtIn.find((l) => l.id === id)!;
  const watching = by('watching');
  const want = by('want');
  const watched = by('finished');
  const dropped = by('dropped');

  // Up next: the first show you're watching that has an episode ready.
  const upNext = watching.showIds
    .map((id) => get(id))
    .map((s) => (s?.loaded ? { s, ep: nextEpisode(s, lib.watchedSet(s.id)) } : null))
    .find((x) => x?.ep);

  return (
    <main className="screen lists">
      <header className="page-head">
        <h1 className="t-page-title">Lists</h1>
        <button type="button" className="icon-btn page-head__action" aria-label="New list" onClick={() => setCreating(account.session ? 'menu' : 'list')}>
          <Icon name="plus" size={22} strokeWidth={2} />
        </button>
      </header>

      {/* Watching: the list you open most */}
      <button type="button" className="watch-hero" onClick={() => (watching.showIds.length ? open('watching') : navigate({ name: 'discover' }))}>
        {(() => {
          // Featured show's wide artwork, full-bleed (or a poster strip when there's no artwork).
          const featured = get(upNext?.s.id ?? watching.showIds[0] ?? want.showIds[0] ?? '');
          return featured?.artwork.backdropPath ? (
            <Artwork art={featured.artwork} kind="backdrop" size="w780" alt="" className="watch-hero__art" />
          ) : (
            <span className="watch-hero__strip" aria-hidden="true">
              {(watching.showIds.length ? watching.showIds : want.showIds).slice(0, 4).map((id) => (
                <Artwork key={id} art={get(id)?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w342" alt="" className="watch-hero__poster" />
              ))}
            </span>
          );
        })()}
        <span className="watch-hero__scrim" aria-hidden="true" />
        <span className="watch-hero__text">
          <span className="watch-hero__eyebrow">{watching.showIds.length ? `Watching · ${countTitles(watching.showIds)}` : 'Nothing in progress'}</span>
          <span className="watch-hero__title">
            {upNext ? `Up next: ${upNext.s.title} ${epLabel(upNext.ep!).replace(' · ', ' ')}` : watching.showIds.length ? 'You’re all caught up' : 'Find something to start'}
          </span>
        </span>
        <Icon name="chevronRight" size={22} className="watch-hero__chev" />
      </button>

      <div className="stack-cards">
        {[want, watched].map((l) => (
          <button key={l.id} type="button" className="stack-card" onClick={() => open(l.id)}>
            <span className="stack-card__fan" aria-hidden="true">
              {l.showIds.length === 0 ? (
                <span className="stack-card__empty" />
              ) : (
                l.showIds.slice(0, 3).map((id) => <Artwork key={id} art={get(id)?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w154" alt="" className="stack-card__poster" />)
              )}
            </span>
            <span className="stack-card__name">{l.name}</span>
            <span className="stack-card__count">{l.showIds.length ? countTitles(l.showIds) : 'Empty'}</span>
          </button>
        ))}
      </div>
      {dropped.showIds.length > 0 && (
        <button type="button" className="dropped-link" onClick={() => open('dropped')}>
          Dropped · {dropped.showIds.length} <Icon name="chevronRight" size={16} />
        </button>
      )}

      {/* Your lists */}
      <section className="lists__section" aria-labelledby="your-lists">
        <div className="lists__head">
          <h2 id="your-lists" className="t-section-title">
            Your Lists
          </h2>
          {custom.length > 0 && <span className="t-caption">Hold a list for options</span>}
        </div>
        {custom.length === 0 ? (
          <button type="button" className="list-empty-card" onClick={() => setCreating('list')}>
            <span className="cover cover--ghost" aria-hidden="true">
              <Icon name="plus" size={26} strokeWidth={2} />
            </span>
            <span>
              <span className="list-empty-card__title">Make your first list</span>
              <span className="list-empty-card__body">Like “Comfort Shows” or “Date Night.” Mix shows and movies.</span>
            </span>
          </button>
        ) : (
          <div className="cover-rail">
            {custom.map((l) => (
              <CoverTile key={l.id} list={l} onMenu={() => setActions(l)} />
            ))}
            <button type="button" className="cover-tile cover-tile--new" onClick={() => setCreating('list')} aria-label="New list">
              <span className="cover cover--ghost">
                <Icon name="plus" size={24} strokeWidth={2} />
              </span>
              <span className="cover-tile__name">New list</span>
            </button>
          </div>
        )}
      </section>

      {/* Shared with friends */}
      <section className="lists__section" aria-labelledby="shared-lists">
        <div className="lists__head">
          <h2 id="shared-lists" className="t-section-title">
            Shared with Friends
          </h2>
          {account.session && shared.lists.length > 0 && (
            <button type="button" className="section__link" onClick={() => setCreating('shared')}>
              New
            </button>
          )}
        </div>
        {account.session === null ? (
          <p className="lists__note">Sign in (on your Profile) to make lists with friends, like a Movie Night list everyone adds to.</p>
        ) : shared.lists.length === 0 ? (
          <button type="button" className="list-empty-card" onClick={() => setCreating('shared')}>
            <span className="cover cover--ghost" aria-hidden="true">
              <Icon name="friends" size={24} />
            </span>
            <span>
              <span className="list-empty-card__title">Start a list with friends</span>
              <span className="list-empty-card__body">Everyone on it can add titles, like a Movie Night list.</span>
            </span>
          </button>
        ) : (
          <ul className="shared-cards">
            {shared.lists.map((l) => {
              const latest = l.items[0];
              const who = latest ? (latest.addedBy === account.userId ? 'You' : l.members.find((m) => m.id === latest.addedBy)?.name.split(' ')[0] ?? 'Someone') : '';
              const others = l.members.filter((m) => m.id !== account.userId);
              return (
                <li key={l.id}>
                  <button type="button" className="shared-card" onClick={() => navigate({ name: 'shared', id: l.id })}>
                    <ListMosaic showIds={l.items.map((i) => i.titleId)} />
                    <span className="shared-card__text">
                      <span className="shared-card__name">{l.name}</span>
                      <span className="shared-card__latest">
                        {latest ? `${who} added ${get(latest.titleId)?.title ?? 'a title'} · ${since(latest.addedAt)}` : 'Empty. Add something!'}
                      </span>
                    </span>
                    <span className="shared-card__who" aria-label={`With ${others.map((m) => m.name).join(', ')}`}>
                      {others.slice(0, 3).map((m) => (
                        <Avatar key={m.id} person={m} size={24} />
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {account.session && <SwapsSection />}

      {/* Made for you */}
      <section className="lists__section" aria-labelledby="made-for-you">
        <h2 id="made-for-you" className="t-section-title">
          Made for You
        </h2>
        <div className="smart-cards">
          {smart.map((l) => {
            const meta = SMART.find((x) => x.id === l.id)!;
            return (
              <button key={l.id} type="button" className="smart-card" onClick={() => open(l.id)}>
                <span className="smart-card__icon" aria-hidden="true">
                  <Icon name={meta.icon} size={18} />
                </span>
                <span className="smart-card__name">{l.name}</span>
                <span className="smart-card__n">{l.showIds.length ? countTitles(l.showIds).replace(' · ', ', ') : 'None yet'}</span>
              </button>
            );
          })}
        </div>
      </section>

      {creating === 'menu' && (
        <Sheet title="New list" onClose={() => setCreating(null)}>
          <div className="new-choice">
            <button type="button" className="me-row" onClick={() => setCreating('list')}>
              <span className="me-row__label">Just for me</span>
              <Icon name="chevronRight" size={22} />
            </button>
            <button type="button" className="me-row" onClick={() => setCreating('shared')}>
              <span className="me-row__label">Shared with friends</span>
              <Icon name="chevronRight" size={22} />
            </button>
          </div>
        </Sheet>
      )}
      {creating === 'list' && <NewListSheet onClose={() => setCreating(null)} />}
      {creating === 'shared' && <NewSharedListSheet onClose={() => setCreating(null)} />}
      {actions && <ListActions list={actions} onClose={() => setActions(null)} />}
    </main>
  );
}

function CoverTile({ list, onMenu }: { list: ListContents; onMenu: () => void }) {
  const press = useLongPress(onMenu);
  return (
    <button
      type="button"
      className="cover-tile"
      {...press.handlers}
      onClick={() => {
        if (!press.fired.current) open(list.id);
      }}
    >
      <ListMosaic showIds={list.showIds} big />
      <span className="cover-tile__name">{list.name}</span>
      <span className="cover-tile__count">{list.showIds.length ? countTitles(list.showIds) : 'Empty'}</span>
    </button>
  );
}

/** Press-and-hold menu for one of your lists: rename, share with friends, delete. */
function ListActions({ list, onClose }: { list: ListContents; onClose: () => void }) {
  const lib = useLibrary();
  const account = useAccount();
  const [mode, setMode] = useState<'menu' | 'rename' | 'share'>('menu');
  const [name, setName] = useState(list.name);
  const [confirm, setConfirm] = useState(false);

  if (mode === 'share') {
    return (
      <NewSharedListSheet
        initialName={list.name}
        titleIds={list.showIds}
        onClose={onClose}
        onCreated={() => {
          lib.deleteList(list.id); // it lives on as the shared list
        }}
      />
    );
  }
  return (
    <Sheet title={list.name} subtitle={countTitles(list.showIds)} onClose={onClose}>
      {mode === 'rename' ? (
        <form
          className="new-list"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) lib.renameList(list.id, name);
            showToast('List renamed');
            onClose();
          }}
        >
          <input className="text-input" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} aria-label="List name" />
          <Button variant="primary" type="submit" disabled={!name.trim()}>
            Save
          </Button>
        </form>
      ) : (
        <div className="new-choice">
          <button type="button" className="me-row" onClick={() => setMode('rename')}>
            <span className="me-row__label">Rename</span>
            <Icon name="chevronRight" size={22} />
          </button>
          {account.session && (
            <button type="button" className="me-row" onClick={() => setMode('share')}>
              <span className="me-row__label">Share with friends</span>
              <Icon name="chevronRight" size={22} />
            </button>
          )}
          <button
            type="button"
            className="me-row"
            onClick={() => {
              if (!confirm) return setConfirm(true);
              lib.deleteList(list.id);
              showToast(`Deleted ${list.name}`);
              onClose();
            }}
          >
            <span className="me-row__label is-danger">{confirm ? 'Tap again to delete' : 'Delete list'}</span>
          </button>
        </div>
      )}
    </Sheet>
  );
}

/** Swap Lists: one per friend, with what you've suggested to each other. */
function SwapsSection() {
  const fr = useFriends();
  const swaps = useSwaps();
  if (!fr.friends.length) return null;
  const rows = fr.friends
    .map((f) => {
      const forMe = swaps.forMe(f.id);
      const fromMe = swaps.fromMe(f.id);
      const latest = [...forMe, ...fromMe].sort((a, b) => b.at.localeCompare(a.at))[0];
      return { f, forMe, fromMe, latest };
    })
    .sort((a, b) => (b.latest?.at ?? '').localeCompare(a.latest?.at ?? ''));
  return (
    <section className="lists__section" aria-labelledby="swaps">
      <div className="lists__head">
        <h2 id="swaps" className="t-section-title">
          Swap Lists
        </h2>
      </div>
      <p className="lists__note lists__note--tight">Recommend shows to each other. Each friend gets their own.</p>
      <ul className="shared-cards">
        {rows.map(({ f, forMe, fromMe }) => {
          const first = f.name.split(' ')[0];
          return (
            <li key={f.id}>
              <button type="button" className="shared-card" onClick={() => navigate({ name: 'swap', id: f.id })}>
                <span className="swap-avatar">
                  <Avatar person={f} size={44} />
                  <span className="swap-avatar__badge" aria-hidden="true">
                    <Icon name="send" size={11} strokeWidth={2.4} />
                  </span>
                </span>
                <span className="shared-card__text">
                  <span className="shared-card__name">Swap with {first}</span>
                  <span className="shared-card__latest">
                    {forMe.length || fromMe.length ? `${forMe.length} for you · ${fromMe.length} for ${first}` : 'Nothing swapped yet'}
                  </span>
                </span>
                <Icon name="chevronRight" size={18} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
