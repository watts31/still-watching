import { titleHold } from '../../components/TitleActions';
import { useEffect, useState } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import type { Show } from '../../data/types';
import { epLabel, nextEpisode } from '../../lib/progress';
import { fmtStars, toStars } from '../../lib/rating';
import { goBack, navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { countTitles, kindOf, useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';
import { useAllLists } from './useListContents';
import { SmartListSheet } from './SmartListSheet';
import { usePremium } from '../../components/Premium';
import { SORT_NAMES, applyRules, describeRules, ruleCount, type Rules } from '../../lib/smartRules';

const emptyText: Record<string, string> = {
  watching: 'Shows you’ve started show up here automatically.',
  want: 'Shows and movies you’ve added but haven’t started show up here.',
  finished: 'Movies you’ve seen and shows you’ve watched to the very end show up here.',
  dropped: 'Shows you gave up on show up here. Drop a show from its page.',
  'smart-rated': 'Rate shows and movies ★4 or higher and they’ll collect here.',
  'smart-friends': 'When friends rate something ★4 or higher, it shows up here.',
  'smart-services': 'Add your streaming services (Profile → Streaming Services), then titles you want to watch that are on them show up here.',
};

export function ListDetail({ id }: { id: string }) {
  const lib = useLibrary();
  const catalog = useCatalog();
  const list = useAllLists().find(id);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(list?.name ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [filter, setFilter] = useState<'all' | 'tv' | 'movie'>('all');
  const premium = usePremium();
  const [rules, setRules] = useState<Rules>({});
  const [sheet, setSheet] = useState<'filter' | 'edit' | null>(null);
  const filtering = ruleCount(rules) > 0 || Boolean(rules.sort);

  useEffect(() => {
    if (list) setName(list.name);
  }, [list?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!list) {
    return (
      <main className="screen placeholder">
        <h1 className="t-page-title">List not found</h1>
        <p>It may have been deleted.</p>
      </main>
    );
  }

  const custom = list.custom;
  const showCount = list.showIds.filter((sid) => kindOf(sid) === 'tv').length;
  const movieCount = list.showIds.length - showCount;
  const mixed = showCount > 0 && movieCount > 0;
  const active = mixed ? filter : 'all';
  const shows = (filtering ? applyRules(list.showIds, rules, lib, catalog.get) : list.showIds)
    .filter((sid) => active === 'all' || kindOf(sid) === active)
    .map((sid) => catalog.get(sid))
    .filter((s): s is Show => Boolean(s));
  const countText = countTitles(list.showIds);

  const caption = (show: Show) => {
    if (list.id === 'watching' && show.loaded) {
      const next = nextEpisode(show, lib.watchedSet(show.id));
      return next ? `Next: ${epLabel(next)}` : 'Caught up';
    }
    const r = lib.ratings[show.id];
    return r ? `★ ${fmtStars(toStars(r))}` : show.year ? String(show.year) : ' ';
  };

  return (
    <main className="screen list-detail">
      <header className="list-detail__bar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
          <Icon name="chevronLeft" size={24} strokeWidth={2} />
        </button>
        <span className="list-detail__tools">
        {premium && list.rules && (
          <button type="button" className="list-detail__edit" onClick={() => setSheet('edit')}>
            Edit rules
          </button>
        )}
        {premium && !list.rules && list.showIds.length > 1 && !editing && (
          <button type="button" className={`list-detail__filter${filtering ? ' is-on' : ''}`} aria-label="Filter and sort" onClick={() => setSheet('filter')}>
            <Icon name="sliders" size={18} strokeWidth={2} />
            {filtering ? `${ruleCount(rules) || 'Sorted'}` : 'Filter'}
          </button>
        )}
        {custom && (
          <button type="button" className="list-detail__edit" onClick={() => {
            if (editing && name.trim() && name.trim() !== custom.name) lib.renameList(custom.id, name);
            setEditing((e) => !e);
            setConfirmDelete(false);
          }}>
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
        </span>
      </header>

      <div className="list-detail__head">
        {editing && custom ? (
          <>
            <label className="visually-hidden" htmlFor="rename-list">
              List name
            </label>
            <input id="rename-list" className="text-input list-detail__rename" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </>
        ) : (
          <h1 className="t-page-title">{list.name}</h1>
        )}
        <p className="t-caption">
          {list.rules ? 'Smart list · ' : ''}
          {countText}
          {custom ? '' : ' · updates automatically'}
        </p>
        {list.blurb && <p className="list-detail__blurb">{list.blurb}</p>}
        {filtering && (
          <p className="list-detail__filtered">
            <span>
              Showing {shows.length}: {describeRules(rules)}
              {rules.sort ? ` · by ${SORT_NAMES[rules.sort].toLowerCase()}` : ''}
            </span>
            <button type="button" onClick={() => setRules({})}>
              Clear
            </button>
          </p>
        )}
      </div>

      {mixed && !filtering && (
        <div className="list-filter" role="tablist" aria-label="Show">
          {(
            [
              ['all', 'All'],
              ['tv', 'Shows'],
              ['movie', 'Movies'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={active === k} className={`genre-chip${active === k ? ' is-active' : ''}`} onClick={() => setFilter(k)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {shows.length === 0 ? (
        <p className="list-detail__empty">{custom ? 'Add shows and movies to this list from their pages.' : emptyText[list.id]}</p>
      ) : (
        <ul className="poster-grid">
          {shows.map((show) => (
            <li key={show.id} className="poster-grid__item">
              <button type="button" className="poster-grid__open" {...titleHold(show.id)} onClick={() => navigate({ name: 'show', id: show.id })} disabled={editing}>
                <Artwork art={show.artwork} kind="poster" size="w342" alt="">
                  {mixed && active === 'all' && show.kind === 'movie' && <span className="poster-kind">Movie</span>}
                </Artwork>
                <span className="poster-grid__title">{show.title}</span>
                <span className="t-caption">{caption(show)}</span>
              </button>
              {editing && custom && (
                <button type="button" className="poster-grid__remove" aria-label={`Remove ${show.title}`} onClick={() => lib.toggleInList(custom.id, show.id)}>
                  <Icon name="close" size={14} strokeWidth={2.6} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {filtering && premium && !custom && (
        <button
          type="button"
          className="sheet__text-btn list-detail__save-smart"
          onClick={() => {
            const id = `rule-${Date.now().toString(36)}`;
            // A filter on one of your lists becomes a smart list over your whole library with the same rules.
            // Keep what made this list this list: its status (e.g. Watched), unless you already picked one.
            const status = (['watching', 'want', 'finished', 'dropped'] as const).find((x) => x === list.id);
            lib.saveSmartList({ id, name: `${list.id === 'finished' ? 'Watched' : list.name} (filtered)`, rules: status && !rules.status?.length ? { ...rules, status: [status] } : rules, createdAt: Date.now() });
            showToast('Saved as a smart list');
            navigate({ name: 'list', id });
          }}
        >
          Save these rules as a Smart List
        </button>
      )}
      {sheet === 'filter' && <SmartListSheet mode={{ kind: 'filter', ids: list.showIds, rules, onApply: setRules }} onClose={() => setSheet(null)} />}
      {sheet === 'edit' && list.rules && <SmartListSheet mode={{ kind: 'edit', list: list.rules }} onClose={() => setSheet(null)} />}
      {editing && custom && (
        <button
          type="button"
          className="sheet__text-btn is-danger list-detail__delete"
          onClick={() => {
            if (!confirmDelete) return setConfirmDelete(true);
            lib.deleteList(custom.id);
            showToast(`Deleted ${custom.name}`);
            navigate({ name: 'lists' }, { replace: true });
          }}
        >
          {confirmDelete ? 'Tap again to delete this list' : 'Delete list'}
        </button>
      )}
    </main>
  );
}
