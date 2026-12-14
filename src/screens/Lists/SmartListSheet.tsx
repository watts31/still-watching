import { useMemo, useState } from 'react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { PRESETS, SORT_NAMES, STATUS_NAMES, applyRules, libraryIds, type Rules, type SmartList, type SortBy, type Status } from '../../lib/smartRules';
import { shortGenre } from '../../lib/stats';
import { showToast } from '../../lib/toast';
import { useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

type Mode = { kind: 'create' } | { kind: 'edit'; list: SmartList } | { kind: 'filter'; ids: string[]; rules: Rules; onApply: (r: Rules) => void };

const MINE: [string, Rules['mine']][] = [
  ['Any', undefined],
  ['Not rated', 'unrated'],
  ['★3+', 3],
  ['★4+', 4],
  ['★4.5+', 4.5],
];
const EVERYONE: [string, number | undefined][] = [
  ['Any', undefined],
  ['★3.5+', 3.5],
  ['★4+', 4],
];
const LENGTH: [string, number | undefined][] = [
  ['Any', undefined],
  ['Under 30m', 30],
  ['Under 100m', 100],
  ['Under 2h', 120],
];
const ERAS: [string, number | undefined, number | undefined][] = [
  ['Any', undefined, undefined],
  ['Before 1990', undefined, 1989],
  ['1990s', 1990, 1999],
  ['2000s', 2000, 2009],
  ['2010s', 2010, 2019],
  ['2020s', 2020, 2029],
];

/** Build a smart list, edit one, or filter any list with the same rules. */
export function SmartListSheet({ mode, onClose, onSaved }: { mode: Mode; onClose: () => void; onSaved?: (id: string) => void }) {
  const lib = useLibrary();
  const { get } = useCatalog();
  const start = mode.kind === 'edit' ? mode.list.rules : mode.kind === 'filter' ? mode.rules : {};
  const [rules, setRules] = useState<Rules>(start);
  const [name, setName] = useState(mode.kind === 'edit' ? mode.list.name : '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pool = mode.kind === 'filter' ? mode.ids : libraryIds(lib);
  const matches = applyRules(pool, rules, lib, get);
  const set = (patch: Partial<Rules>) => setRules((r) => ({ ...r, ...patch }));
  const toggle = <T,>(arr: T[] | undefined, v: T) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);

  // Genres that actually appear in your library, most common first.
  const genres = useMemo(() => {
    const n = new Map<string, number>();
    for (const id of libraryIds(lib)) for (const g of new Set((get(id)?.genres ?? []).map(shortGenre))) n.set(g, (n.get(g) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([g]) => g).slice(0, 14);
  }, [lib, get]);

  const era = ERAS.find(([, f, t]) => f === rules.yearFrom && t === rules.yearTo)?.[0] ?? 'Any';
  const save = () => {
    if (mode.kind === 'filter') {
      mode.onApply(rules);
      return onClose();
    }
    const list: SmartList = mode.kind === 'edit' ? { ...mode.list, name: name.trim() || mode.list.name, rules } : { id: `rule-${Date.now().toString(36)}`, name: name.trim() || 'Smart List', rules, createdAt: Date.now() };
    lib.saveSmartList(list);
    showToast(mode.kind === 'edit' ? 'Smart list updated' : `Made ${list.name}`);
    onSaved?.(list.id);
    onClose();
  };

  const Chips = <T,>({ options, value, onPick, label }: { options: [string, T][]; value: T; onPick: (v: T) => void; label: string }) => (
    <div className="search__chips smart-sheet__chips" role="radiogroup" aria-label={label}>
      {options.map(([l, v]) => (
        <button key={l} type="button" role="radio" aria-checked={value === v} className={`genre-chip${value === v ? ' is-active' : ''}`} onClick={() => onPick(v)}>
          {l}
        </button>
      ))}
    </div>
  );

  return (
    <Sheet
      title={mode.kind === 'filter' ? 'Filter & Sort' : mode.kind === 'edit' ? 'Edit Smart List' : 'New Smart List'}
      subtitle={mode.kind === 'filter' ? 'Narrow down this list' : 'Pick rules once. It keeps itself up to date.'}
      onClose={onClose}
    >
      <div className="smart-sheet">
        {mode.kind === 'create' && (
          <>
            <p className="ins-sub">Start from</p>
            <div className="search__chips smart-sheet__chips">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className={`genre-chip${name === p.name ? ' is-active' : ''}`}
                  onClick={() => {
                    setRules(p.rules);
                    setName(p.name);
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </>
        )}
        {mode.kind !== 'filter' && (
          <>
            <p className="ins-sub">Name</p>
            <input className="text-input" placeholder="Like “Sunday Movies”" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </>
        )}

        <p className="ins-sub">Type</p>
        <Chips label="Type" options={[['Both', undefined], ['Shows', 'tv'], ['Movies', 'movie']] as [string, Rules['kind']][]} value={rules.kind} onPick={(v) => set({ kind: v })} />

        <p className="ins-sub">Status</p>
        <div className="search__chips smart-sheet__chips">
          {(Object.keys(STATUS_NAMES) as Status[]).map((s) => (
            <button key={s} type="button" aria-pressed={rules.status?.includes(s) ?? false} className={`genre-chip${rules.status?.includes(s) ? ' is-active' : ''}`} onClick={() => set({ status: toggle(rules.status, s) })}>
              {STATUS_NAMES[s]}
            </button>
          ))}
        </div>

        {genres.length > 0 && (
          <>
            <p className="ins-sub">Genres</p>
            <div className="search__chips smart-sheet__chips smart-sheet__wrap">
              {genres.map((g) => (
                <button key={g} type="button" aria-pressed={rules.genres?.includes(g) ?? false} className={`genre-chip${rules.genres?.includes(g) ? ' is-active' : ''}`} onClick={() => set({ genres: toggle(rules.genres, g) })}>
                  {g}
                </button>
              ))}
            </div>
          </>
        )}

        <p className="ins-sub">Your rating</p>
        <Chips label="Your rating" options={MINE} value={rules.mine} onPick={(v) => set({ mine: v })} />

        <p className="ins-sub">Everyone’s rating</p>
        <Chips label="Everyone's rating" options={EVERYONE} value={rules.everyone} onPick={(v) => set({ everyone: v })} />

        <p className="ins-sub">Length</p>
        <Chips label="Length" options={LENGTH} value={rules.maxMinutes} onPick={(v) => set({ maxMinutes: v })} />

        <p className="ins-sub">Era</p>
        <Chips
          label="Era"
          options={ERAS.map(([l]) => [l, l] as [string, string])}
          value={era}
          onPick={(l) => {
            const e = ERAS.find(([x]) => x === l)!;
            set({ yearFrom: e[1], yearTo: e[2] });
          }}
        />

        <button type="button" role="switch" aria-checked={Boolean(rules.onServices)} className="toggle-row smart-sheet__toggle" onClick={() => set({ onServices: !rules.onServices })}>
          <span className="toggle-row__text">
            <span>On my streaming services</span>
            <span className="t-caption">{lib.services.length ? 'Only what you can stream right now' : 'Add your services in Settings first'}</span>
          </span>
          <span className={`switch${rules.onServices ? ' is-on' : ''}`} aria-hidden="true">
            <span className="switch__knob" />
          </span>
        </button>

        <p className="ins-sub">Sort by</p>
        <Chips label="Sort by" options={[['Default', undefined], ...(Object.keys(SORT_NAMES) as SortBy[]).map((k) => [SORT_NAMES[k], k] as [string, SortBy])]} value={rules.sort} onPick={(v) => set({ sort: v })} />

        <div className="smart-sheet__foot">
          <Button variant="primary" onClick={save}>
            {mode.kind === 'filter' ? `Show ${matches.length} ${matches.length === 1 ? 'title' : 'titles'}` : `Save · ${matches.length} ${matches.length === 1 ? 'title' : 'titles'} now`}
          </Button>
          {mode.kind === 'filter' && Object.keys(rules).length > 0 && (
            <button type="button" className="section__link" onClick={() => setRules({})}>
              Clear all
            </button>
          )}
          {mode.kind === 'edit' && (
            <button
              type="button"
              className="section__link is-danger"
              onClick={() => {
                if (!confirmDelete) return setConfirmDelete(true);
                lib.deleteSmartList(mode.list.id);
                showToast(`Deleted ${mode.list.name}`);
                onClose();
                history.back();
              }}
            >
              {confirmDelete ? 'Tap again to delete' : 'Delete smart list'}
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
