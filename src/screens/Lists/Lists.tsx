import { useState } from 'react';
import { ChronoCard } from './ChronoCard';
import { CHRONO } from '../../data/chrono';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { useLongPress } from '../../lib/useLongPress';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { countTitles, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { useSharedLists } from '../../state/sharedLists';
import { useFriends } from '../../state/friends';
import { useSwaps } from '../../state/swaps';
import { NewSharedListSheet } from '../Shared/NewSharedListSheet';
import { ListMosaic } from './ListMosaic';
import { SmartListSheet } from './SmartListSheet';
import { PremiumTag, openPremium } from '../../components/Premium';
import { NewListSheet } from './NewListSheet';
import { SMART, useAllLists, type ListContents } from './useListContents';

const open = (id: string) => navigate({ name: 'list', id });

/** Hold a finger on something for half a second (without scrolling) to get its menu. */

/** The Lists tab: what you're watching up top, your lists as covers, shared lists, and lists made for you. */
export function Lists() {
  const account = useAccount();
  const shared = useSharedLists();
  const { get } = useCatalog();
  const { builtIn, custom, smart, ruled } = useAllLists();
  const canSmart = account.premium || account.isAdmin;
  const [newSmart, setNewSmart] = useState(false);
  const [creating, setCreating] = useState<'menu' | 'list' | 'shared' | null>(null);
  const [actions, setActions] = useState<ListContents | null>(null);

  const by = (id: string) => builtIn.find((l) => l.id === id)!;
  const watching = by('watching');
  const want = by('want');
  const watched = by('finished');
  const dropped = by('dropped');

  const [filter, setFilter] = useState<'all' | 'mine' | 'shared'>('all');
  const hasBoth = custom.length > 0 && shared.lists.length > 0;
  const showMine = filter !== 'shared';
  const showShared = filter !== 'mine' && Boolean(account.session);

  return (
    <main className="screen lists">
      <header className="page-head">
        <h1 className="t-page-title">Lists</h1>
        <button type="button" className="icon-btn page-head__action" aria-label="New list" onClick={() => setCreating(account.session ? 'menu' : 'list')}>
          <Icon name="plus" size={22} strokeWidth={2} />
        </button>
      </header>

      {/* Your library: the three lists everyone has */}
      <div className="lib-tiles">
        {[watching, want, watched].map((l) => (
          <button key={l.id} type="button" className="lib-tile" onClick={() => open(l.id)}>
            <ListMosaic showIds={l.showIds} big />
            <span className="lib-tile__name">{l.id === 'finished' ? 'Watched' : l.name}</span>
            <span className="lib-tile__count">{l.showIds.length ? countTitles(l.showIds) : 'Empty'}</span>
          </button>
        ))}
      </div>
      {dropped.showIds.length > 0 && (
        <button type="button" className="dropped-link" onClick={() => open('dropped')}>
          Dropped · {dropped.showIds.length} <Icon name="chevronRight" size={16} />
        </button>
      )}

      {/* Your lists and shared lists, one grid */}
      <section className="lists__section" aria-labelledby="your-lists">
        <div className="lists__head">
          <h2 id="your-lists" className="t-section-title">
            Your Lists
          </h2>
          {hasBoth && (
            <div className="list-filter" role="tablist" aria-label="Show">
              {(['all', 'mine', 'shared'] as const).map((f) => (
                <button key={f} type="button" role="tab" aria-selected={filter === f} className={filter === f ? 'is-on' : undefined} onClick={() => setFilter(f)}>
                  {f === 'all' ? 'All' : f === 'mine' ? 'Mine' : 'Shared'}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="cover-grid">
          {showMine && custom.map((l) => <CoverTile key={l.id} list={l} onMenu={() => setActions(l)} />)}
          {showShared &&
            shared.lists.map((l) => {
              const latest = l.items[0];
              const who = latest ? (latest.addedBy === account.userId ? 'You' : l.members.find((m) => m.id === latest.addedBy)?.name.split(' ')[0] ?? 'Someone') : '';
              const others = l.members.filter((m) => m.id !== account.userId);
              return (
                <button key={l.id} type="button" className="cover-tile" onClick={() => navigate({ name: 'shared', id: l.id })}>
                  <span className="cover-tile__art">
                    <ListMosaic showIds={l.items.map((i) => i.titleId)} big />
                    <span className="cover-tile__who" aria-label={`With ${others.map((m) => m.name).join(', ')}`}>
                      {others.slice(0, 3).map((m) => (
                        <Avatar key={m.id} person={m} size={22} />
                      ))}
                    </span>
                  </span>
                  <span className="cover-tile__name">{l.name}</span>
                  <span className="cover-tile__count">
                    {latest ? `${who} added ${get(latest.titleId)?.title ?? 'a title'}` : 'Shared · empty'}
                  </span>
                </button>
              );
            })}
          <button type="button" className="cover-tile cover-tile--new" onClick={() => setCreating(account.session ? 'menu' : 'list')} aria-label="New list">
            <span className="cover cover--ghost">
              <Icon name="plus" size={24} strokeWidth={2} />
            </span>
            <span className="cover-tile__name">New list</span>
            <span className="cover-tile__count">{custom.length + shared.lists.length ? 'Mine or shared' : 'Like “Comfort Shows”'}</span>
          </button>
        </div>
        {custom.length > 0 && <p className="lists__hint">Hold a list to rename, share or delete it.</p>}
      </section>

      {canSmart && (
        <section className="lists__section" aria-labelledby="smart-lists">
          <div className="lists__head">
            <h2 id="smart-lists" className="t-section-title">
              Your Smart Lists
            </h2>
            <PremiumTag />
          </div>
          <p className="lists__hint lists__hint--top">They fill themselves from rules you pick, and stay up to date.</p>
          <div className="smart-cards">
            {canSmart &&
              ruled.map((l) => (
                <button key={l.id} type="button" className="smart-card is-yours" onClick={() => open(l.id)}>
                  <span className="smart-card__icon" aria-hidden="true">
                    <Icon name="discover" size={18} />
                  </span>
                  <span className="smart-card__name">{l.name}</span>
                  <span className="smart-card__n">{l.showIds.length ? countTitles(l.showIds).replace(' · ', ', ') : 'None right now'}</span>
                </button>
              ))}
            {canSmart && (
              <button type="button" className="smart-card smart-card--new" onClick={() => (account.premium ? setNewSmart(true) : openPremium())}>
                <span className="smart-card__icon" aria-hidden="true">
                  <Icon name="plus" size={18} />
                </span>
                <span className="smart-card__name">New Smart List</span>
                <span className="smart-card__n">Pick a few rules</span>
              </button>
            )}
          </div>
        </section>
      )}

      {canSmart && (
        <section className="lists__section" aria-labelledby="chrono">
          <div className="lists__head">
            <h2 id="chrono" className="t-section-title">
              Chrono Collections
            </h2>
            <PremiumTag />
          </div>
          <p className="lists__hint lists__hint--top">Whole franchises in story order, with your progress.</p>
          <div className="chrono-cards">
            {CHRONO.map((c) => (
              <ChronoCard key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}

      {account.session && <SwapStrip />}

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
      {newSmart && <SmartListSheet mode={{ kind: 'create' }} onClose={() => setNewSmart(false)} onSaved={(id) => open(id)} />}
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
      <span className="cover-tile__art">
        <ListMosaic showIds={list.showIds} big />
      </span>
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

/** Swap Lists: a row of friends; the blue count is picks they sent you that you haven't started. */
function SwapStrip() {
  const fr = useFriends();
  const swaps = useSwaps();
  const lib = useLibrary();
  if (!fr.friends.length) return null;
  const rows = fr.friends
    .map((f) => {
      const forMe = swaps.forMe(f.id);
      const fresh = forMe.filter((r) => !(lib.watched[r.titleId]?.length) && !lib.ratings[r.titleId]).length;
      const latest = [...forMe, ...swaps.fromMe(f.id)].sort((a, b) => b.at.localeCompare(a.at))[0];
      return { f, fresh, latest };
    })
    .sort((a, b) => b.fresh - a.fresh || (b.latest?.at ?? '').localeCompare(a.latest?.at ?? ''));
  return (
    <section className="lists__section" aria-labelledby="swaps">
      <div className="lists__head">
        <h2 id="swaps" className="t-section-title">
          Swap Lists
        </h2>
        <span className="t-caption">Picks for each other</span>
      </div>
      <div className="friend-strip swap-strip">
        {rows.map(({ f, fresh }) => (
          <button key={f.id} type="button" className="friend-strip__item" onClick={() => navigate({ name: 'swap', id: f.id })}>
            <span className="swap-strip__pic">
              <Avatar person={f} size={58} />
              {fresh > 0 && <span className="swap-strip__n">{fresh > 9 ? '9+' : fresh}</span>}
            </span>
            <span>{f.name.split(' ')[0]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
