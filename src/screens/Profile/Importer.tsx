import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import type { ImportResult } from '../../lib/importApply';
import { matchRows, readZip, rowsFromFiles, type ImportRow, type Matched, type Source } from '../../lib/importer';
import { navigate } from '../../lib/router';
import { useLibrary } from '../../state/library';

type Step =
  | { s: 'pick' }
  | { s: 'how'; source: Source }
  | { s: 'reading' }
  | { s: 'matching'; rows: ImportRow[]; done: number }
  | { s: 'review'; items: Matched[] }
  | { s: 'done'; result: ImportResult };

const SOURCES: { id: Source | 'tvtime'; name: string; what: string; tone: string }[] = [
  { id: 'letterboxd', name: 'Letterboxd', what: 'Films, ratings, watch dates, watchlist', tone: '#00c030' },
  { id: 'imdb', name: 'IMDb', what: 'Ratings and watchlist, shows and movies', tone: '#f5c518' },
  { id: 'tvtime', name: 'TV Time', what: 'Coming soon', tone: '#ffd400' },
];

const HOW: Record<Source, { steps: string[]; file: string }> = {
  letterboxd: {
    steps: ['On letterboxd.com in your browser (the app can’t export), open Settings, then the Data tab.', 'Tap Export Your Data. A ZIP file downloads.', 'Come back here and choose that ZIP. No need to open it.'],
    file: 'Choose the ZIP',
  },
  imdb: {
    steps: ['On imdb.com, open Your Ratings. Tap the ⋯ menu, then Export.', 'Do the same on your Watchlist if you want it too.', 'When IMDb says the exports are ready (under Your Exports), download them and choose both here.'],
    file: 'Choose the CSV files',
  },
};

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Settings → Import from Another App: bring your history over from Letterboxd or IMDb. */
export function Importer() {
  const lib = useLibrary();
  const [step, setStep] = useState<Step>({ s: 'pick' });
  const [error, setError] = useState('');
  const [replace, setReplace] = useState(false);
  const [showMissed, setShowMissed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);

  // Leaving the page stops matching.
  useEffect(() => () => abort.current?.abort(), []);

  const readFiles = async (list: FileList | null) => {
    if (!list?.length) return;
    setError('');
    setStep({ s: 'reading' });
    try {
      const files = new Map<string, string>();
      for (const f of Array.from(list)) {
        if (/\.zip$/i.test(f.name) || f.type.includes('zip')) for (const [k, v] of await readZip(await f.arrayBuffer())) files.set(k, v);
        else files.set(f.name, await f.text());
      }
      const { rows } = rowsFromFiles(files);
      if (!rows.length) {
        setError('That file doesn’t look like a Letterboxd or IMDb export. Check the steps and try again.');
        setStep({ s: 'pick' });
        return;
      }
      const ctl = new AbortController();
      abort.current = ctl;
      setStep({ s: 'matching', rows, done: 0 });
      const items = await matchRows(rows, (done) => setStep((p) => (p.s === 'matching' ? { ...p, done } : p)), ctl.signal);
      if (ctl.signal.aborted) return;
      setStep({ s: 'review', items });
    } catch {
      setError('Couldn’t read that file. If it’s a ZIP, choose it without unzipping it first.');
      setStep({ s: 'pick' });
    }
  };

  const review = step.s === 'review' ? step.items : null;
  const summary = useMemo(() => {
    if (!review) return null;
    const found = review.filter((m) => m.match);
    const missed = review.filter((m) => !m.match);
    const clashes = found.filter((m) => m.stars != null && m.match && lib.ratings[`${m.match.kind}-${m.match.tmdbId}`] != null && m.match.season == null).length;
    const preview = lib.importTitles(found, { replaceRatings: replace }, true);
    return { found, missed, clashes, preview };
  }, [review, lib, replace]);

  const chooser = (
    <input
      ref={fileRef}
      type="file"
      accept=".zip,.csv,application/zip,text/csv"
      multiple
      hidden
      onChange={(e) => {
        void readFiles(e.target.files);
        e.target.value = '';
      }}
    />
  );

  if (step.s === 'pick')
    return (
      <div className="imp">
        <p className="imp__lead">Bring your history over: what you’ve watched, your ratings and your watchlist. Nothing in your library is removed.</p>
        {error && <p className="imp__error">{error}</p>}
        <div className="imp-sources">
          {SOURCES.map((src) => (
            <button key={src.id} type="button" className="imp-source" disabled={src.id === 'tvtime'} onClick={() => src.id !== 'tvtime' && setStep({ s: 'how', source: src.id })}>
              <span className="imp-source__mark" style={{ background: src.tone }}>
                {src.name[0]}
              </span>
              <span className="imp-source__text">
                <b>{src.name}</b>
                <span>{src.what}</span>
              </span>
              {src.id !== 'tvtime' && <Icon name="chevronRight" size={22} strokeWidth={1.6} />}
            </button>
          ))}
        </div>
      </div>
    );

  if (step.s === 'how') {
    const how = HOW[step.source];
    return (
      <div className="imp">
        {chooser}
        <ol className="imp-steps">
          {how.steps.map((t, i) => (
            <li key={i}>
              <span className="imp-steps__n">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <button type="button" className="admin-btn is-primary imp__go" onClick={() => fileRef.current?.click()}>
          {how.file}
        </button>
        <button type="button" className="imp__back" onClick={() => setStep({ s: 'pick' })}>
          Pick another app
        </button>
      </div>
    );
  }

  if (step.s === 'reading' || step.s === 'matching') {
    const total = step.s === 'matching' ? step.rows.length : 0;
    const done = step.s === 'matching' ? step.done : 0;
    return (
      <div className="imp imp--center">
        <p className="t-section-title">{step.s === 'reading' ? 'Reading your file…' : `Finding ${plural(total, 'title')}`}</p>
        <div className="imp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total || 1} aria-valuenow={done}>
          <i style={{ width: total ? `${(done / total) * 100}%` : '4%' }} />
        </div>
        <p className="t-caption">{total ? `${done.toLocaleString()} of ${total.toLocaleString()}. Keep this screen open.` : ' '}</p>
        {step.s === 'matching' && (
          <button
            type="button"
            className="imp__back"
            onClick={() => {
              abort.current?.abort();
              setStep({ s: 'pick' });
            }}
          >
            Cancel
          </button>
        )}
      </div>
    );
  }

  if (step.s === 'review' && summary) {
    const { found, missed, clashes, preview } = summary;
    const nothing = !preview.watched && !preview.rated && !preview.watchlist;
    return (
      <div className="imp">
        <p className="t-section-title">Found {plural(found.length, 'title')}</p>
        <ul className="imp-counts">
          <li>
            <b>{preview.watched.toLocaleString()}</b>
            <span>watched</span>
          </li>
          <li>
            <b>{preview.rated.toLocaleString()}</b>
            <span>ratings</span>
          </li>
          <li>
            <b>{preview.watchlist.toLocaleString()}</b>
            <span>to watch</span>
          </li>
        </ul>
        {preview.skipped > 0 && <p className="t-caption">{plural(preview.skipped, 'title')} already in your library just as it is.</p>}

        {clashes > 0 && (
          <button type="button" role="switch" aria-checked={replace} className="toggle-row imp-toggle" onClick={() => setReplace((v) => !v)}>
            <span className="toggle-row__text">
              <span>Use their ratings</span>
              <span className="t-caption">{plural(clashes, 'title')} you already rated here. Off keeps yours.</span>
            </span>
            <span className={`switch${replace ? ' is-on' : ''}`} aria-hidden="true">
              <span className="switch__knob" />
            </span>
          </button>
        )}

        {missed.length > 0 && (
          <div className="imp-missed">
            <button type="button" className="imp-missed__head" aria-expanded={showMissed} onClick={() => setShowMissed((v) => !v)}>
              <span>
                Couldn’t find {plural(missed.length, 'title')}
              </span>
              <Icon name="chevronRight" size={20} strokeWidth={1.8} />
            </button>
            {showMissed && (
              <ul>
                {missed.slice(0, 200).map((m, i) => (
                  <li key={i}>
                    {m.name}
                    {m.year ? ` (${m.year})` : ''}
                  </li>
                ))}
                {missed.length > 200 && <li>…and {missed.length - 200} more</li>}
              </ul>
            )}
          </div>
        )}

        <button
          type="button"
          className="admin-btn is-primary imp__go"
          disabled={nothing}
          onClick={() => setStep({ s: 'done', result: lib.importTitles(found, { replaceRatings: replace }) })}
        >
          {nothing ? 'Nothing new to add' : 'Import'}
        </button>
        <p className="t-caption imp__note">Friends won’t get a feed post for any of this.</p>
      </div>
    );
  }

  if (step.s === 'done') {
    const r = step.result;
    return (
      <div className="imp imp--center">
        <span className="imp__check">
          <Icon name="check" size={30} strokeWidth={3} />
        </span>
        <p className="t-section-title">All set</p>
        <p className="t-caption">
          {[r.watched && `${plural(r.watched, 'watch', 'watches')} logged`, r.rated && `${plural(r.rated, 'rating')} added`, r.watchlist && `${plural(r.watchlist, 'title')} to watch`].filter(Boolean).join(' · ')}
        </p>
        <p className="t-caption">Posters fill in over the next minute or two.</p>
        <button type="button" className="admin-btn is-primary imp__go" onClick={() => navigate({ name: 'lists' })}>
          See Your Lists
        </button>
      </div>
    );
  }
  return null;
}
