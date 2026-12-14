/**
 * Insights (Premium): your watching, in depth. Rhythm (when you watch), taste, you as a critic,
 * the people you keep watching, and your shows. Sections appear once there's enough data.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Artwork } from '../../components/Artwork';
import { Icon } from '../../components/Icon';
import { PremiumTag, openPremium, usePremium } from '../../components/Premium';
import { titleHold } from '../../components/TitleActions';
import { computeInsights, dayKey } from '../../lib/insights';
import { epLabelFromKey } from '../../lib/progress';
import { fmtStars } from '../../lib/rating';
import { navigate } from '../../lib/router';
import { Face } from '../Discover/PeopleRail';
import { useCatalog } from '../../state/catalog';
import { useLibrary } from '../../state/library';

const SHOWS = '#4f7dff';
const MOVIES = '#e76624';
/** One blue, dark → bright with more watching. */
const HEAT = ['rgba(255,255,255,0.06)', '#1f3f86', '#2c58b8', '#4f7dff', '#9db6ff'];

const hrs = (min: number) => {
  const h = min / 60;
  return h < 1 ? `${Math.round(min)}m` : h < 10 ? `${h.toFixed(1).replace(/\.0$/, '')}h` : `${Math.round(h)}h`;
};
const day = (k: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) => new Date(`${k}T12:00`).toLocaleDateString([], opts);
const signed = (n: number) => (Math.abs(n) < 0.05 ? '±0.0' : `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}`);

export function Insights() {
  const premium = usePremium();
  const lib = useLibrary();
  const { get } = useCatalog();
  const ins = useMemo(() => computeInsights(lib, get), [lib, get]);

  if (!premium) {
    return (
      <section className="settings__section rwh-locked">
        <PremiumTag />
        <p className="t-section-title">Your watching, in depth</p>
        <p className="t-caption">When you watch, your streaks and binges, your taste by genre and decade, how you rate compared to everyone, the actors you keep coming back to, and more. Part of Premium.</p>
        <button type="button" className="admin-btn is-primary" onClick={openPremium}>
          About Premium
        </button>
      </section>
    );
  }

  const t = ins.totals;
  const days = t.minutes / 60 / 24;
  return (
    <div className="ins">
      {/* Headline */}
      <section className="ins-hero">
        <p className="ins-hero__big">
          {hrs(t.minutes)}
          <span>watched</span>
        </p>
        <p className="ins-hero__sub">
          {days >= 1 ? `That’s ${days.toFixed(1).replace(/\.0$/, '')} days of your life. ` : ''}
          {t.episodes.toLocaleString()} episode{t.episodes === 1 ? '' : 's'} · {t.movies.toLocaleString()} movie{t.movies === 1 ? '' : 's'}
        </p>
        {t.minutes > 0 && (
          <>
            <div className="ins-split" role="img" aria-label={`Shows ${Math.round((t.tvMinutes / t.minutes) * 100)}%, movies ${Math.round((t.movieMinutes / t.minutes) * 100)}%`}>
              {t.tvMinutes > 0 && <span style={{ flexGrow: t.tvMinutes, background: SHOWS }} />}
              {t.movieMinutes > 0 && <span style={{ flexGrow: t.movieMinutes, background: MOVIES }} />}
            </div>
            <div className="ins-legend">
              <span>
                <i style={{ background: SHOWS }} /> Shows {hrs(t.tvMinutes)}
              </span>
              <span>
                <i style={{ background: MOVIES }} /> Movies {hrs(t.movieMinutes)}
              </span>
            </div>
          </>
        )}
        <div className="ins-tiles">
          <Tile n={t.showsFinished} label="Shows finished" />
          <Tile n={t.showsStarted} label="Shows started" />
          <Tile n={t.showsStarted ? `${Math.round((t.showsFinished / t.showsStarted) * 100)}%` : '–'} label="Finish rate" />
          <Tile n={t.avgEpisodeMin ? `${t.avgEpisodeMin}m` : '–'} label="Avg episode" />
        </div>
      </section>

      <Rhythm ins={ins} get={get} />

      {/* Taste */}
      {ins.taste.genres.length > 0 && (
        <Block title="Your Taste" hint="Genres by hours watched, with your average rating">
          <ul className="ins-bars">
            {ins.taste.genres.map((g) => (
              <li key={g.name}>
                <span className="ins-bars__name">{g.name}</span>
                <span className="ins-bars__track">
                  <span className="ins-bars__fill" style={{ width: `${(g.minutes / ins.taste.genres[0].minutes) * 100}%` }} />
                </span>
                <span className="ins-bars__val">
                  {hrs(g.minutes)}
                  {g.avg !== undefined && <em>★ {fmtStars(g.avg)}</em>}
                </span>
              </li>
            ))}
          </ul>
          {ins.taste.favoriteGenre && (
            <Callout icon="star">
              You rate <b>{ins.taste.favoriteGenre.name}</b> highest, averaging ★ {fmtStars(ins.taste.favoriteGenre.avg)}.
            </Callout>
          )}
          {ins.taste.decades.length > 1 && <Decades decades={ins.taste.decades} />}
        </Block>
      )}

      <Critic ins={ins} get={get} />

      {/* People */}
      {(ins.people.actors.length > 0 || ins.people.directors.length > 0) && (
        <Block title="Your People" hint="Who shows up most in what you’ve watched">
          {ins.people.actors.length > 0 && (
            <>
              <p className="ins-sub">Actors</p>
              <div className="related__row ins-faces" role="list">
                {ins.people.actors.map((p) => (
                  <Face key={p.id} id={p.id} name={p.name} n={p.titles} caption={`${p.titles} titles${p.avg !== undefined ? ` · ★ ${fmtStars(p.avg)}` : ''}`} />
                ))}
              </div>
            </>
          )}
          {ins.people.directors.length > 0 && (
            <>
              <p className="ins-sub">Directors & creators</p>
              <div className="related__row ins-faces" role="list">
                {ins.people.directors.map((p) => (
                  <Face key={p.id} id={p.id} name={p.name} n={p.titles} caption={`${p.titles} titles${p.avg !== undefined ? ` · ★ ${fmtStars(p.avg)}` : ''}`} />
                ))}
              </div>
            </>
          )}
        </Block>
      )}

      {/* Shows */}
      {(ins.shows.topEpisodes.length > 0 || ins.shows.longestFinished) && (
        <Block title="Your Shows">
          {ins.shows.bestByEpisodes && (
            <Callout icon="check">
              <b>{get(ins.shows.bestByEpisodes.id)?.title ?? 'One show'}</b> has your best episodes on average: ★ {fmtStars(ins.shows.bestByEpisodes.avg)} across {ins.shows.bestByEpisodes.count} rated.
            </Callout>
          )}
          {ins.shows.longestFinished && (
            <Callout icon="film">
              Longest show you’ve finished: <b>{get(ins.shows.longestFinished.id)?.title ?? '…'}</b>, {ins.shows.longestFinished.episodes} episodes.
            </Callout>
          )}
          {ins.shows.topEpisodes.length > 0 && (
            <>
              <p className="ins-sub">Your top episodes</p>
              <ol className="ins-list">
                {ins.shows.topEpisodes.map((e, i) => (
                  <TitleLine key={`${e.id}${e.ep}`} id={e.id} get={get} rank={i + 1} sub={`${epLabelFromKey(e.ep)}${e.title ? ` · ${e.title}` : ''}`} value={`★ ${fmtStars(e.rating)}`} />
                ))}
              </ol>
            </>
          )}
        </Block>
      )}
    </div>
  );
}

type Get = ReturnType<typeof useCatalog>['get'];
type Ins = ReturnType<typeof computeInsights>;

function Rhythm({ ins, get }: { ins: Ins; get: Get }) {
  const r = ins.rhythm;
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(1, ...r.heat.map((h) => h.minutes));
  const level = (m: number) => (m <= 0 ? 0 : Math.min(4, 1 + Math.floor((m / max) * 3.999)));
  const sel = r.heat.find((h) => h.day === picked);
  const wkMax = Math.max(1, ...r.weekdays);
  const partTotal = r.dayParts.reduce((a, p) => a + p.minutes, 0);
  const change = r.lastWeek ? Math.round(((r.thisWeek - r.lastWeek) / r.lastWeek) * 100) : null;

  if (r.dated < 3) {
    return (
      <Block title="Your Rhythm">
        <Callout icon="calendar">
          Streaks, binges, your busiest days and when you usually watch all build from the dates of what you watch. {r.since ? `Dates started ${day(dayKey(Date.parse(r.since)))}` : 'Dates started recording on Dec 14'}, so this fills in as you go.
        </Callout>
      </Block>
    );
  }
  return (
    <Block title="Your Rhythm" hint={r.since ? `Since ${day(dayKey(Date.parse(r.since)), { month: 'short', day: 'numeric', year: 'numeric' })}` : undefined}>
      <div className="ins-tiles">
        <Tile n={r.streak} label={r.streak === 1 ? 'Day streak' : 'Day streak'} accent={r.streak >= 3} />
        <Tile n={r.longestStreak} label="Longest streak" />
        <Tile n={hrs(r.thisWeek)} label="This week" note={r.thisWeek === 0 ? (r.lastWeek ? `Last week ${hrs(r.lastWeek)}` : undefined) : change === null ? undefined : `${change >= 0 ? '▲' : '▼'} ${Math.abs(change)}% vs last week`} />
        <Tile n={hrs(r.last30)} label="Last 30 days" />
      </div>

      <div className="ins-heat" role="grid" aria-label="Last 12 weeks of watching">
        {r.heat.map((h) => (
          <button
            key={h.day}
            type="button"
            className={`ins-heat__cell${h.day === picked ? ' is-picked' : ''}`}
            style={{ background: h.future ? 'transparent' : HEAT[level(h.minutes)] }}
            disabled={h.future}
            aria-label={`${day(h.day)}: ${h.minutes ? hrs(h.minutes) : 'nothing'}`}
            onClick={() => setPicked(h.day === picked ? null : h.day)}
          />
        ))}
      </div>
      <p className="ins-heat__readout t-caption">
        {sel ? (
          <>
            <b>{day(sel.day, { weekday: 'long', month: 'short', day: 'numeric' })}</b> · {sel.minutes ? `${hrs(sel.minutes)} watched` : 'Nothing logged'}
          </>
        ) : (
          <>
            Last 12 weeks · tap a day <span className="ins-heat__key">{HEAT.map((c, i) => <i key={i} style={{ background: c }} />)}</span>
          </>
        )}
      </p>

      <p className="ins-sub">Your week</p>
      <div className="ins-week" role="img" aria-label="Hours watched by day of the week">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <div key={i} className="ins-week__col">
            <span className="ins-week__val">{r.weekdays[i] ? hrs(r.weekdays[i]) : ''}</span>
            <span className="ins-week__bar" style={{ height: `${Math.max(3, (r.weekdays[i] / wkMax) * 100)}%`, opacity: r.weekdays[i] ? 1 : 0.25 }} />
            <span className="ins-week__day">{d}</span>
          </div>
        ))}
      </div>

      {partTotal > 0 && (
        <>
          <p className="ins-sub">When you watch</p>
          <div className="ins-parts">
            {r.dayParts.map((p) => (
              <div key={p.label} className={`ins-parts__item${p.minutes === Math.max(...r.dayParts.map((x) => x.minutes)) ? ' is-top' : ''}`}>
                <strong>{Math.round((p.minutes / partTotal) * 100)}%</strong>
                <span>{p.label}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {r.binge && (
        <Callout icon="film">
          Biggest binge: <b>{r.binge.count} episodes of {get(r.binge.id)?.title ?? 'one show'}</b> on {day(r.binge.day, { weekday: 'long', month: 'short', day: 'numeric' })}.
        </Callout>
      )}
      {r.busiestDay && (
        <Callout icon="calendar">
          Busiest day: <b>{hrs(r.busiestDay.minutes)}</b> on {day(r.busiestDay.day, { month: 'long', day: 'numeric' })}.
        </Callout>
      )}
    </Block>
  );
}

function Critic({ ins, get }: { ins: Ins; get: Get }) {
  const c = ins.critic;
  if (!c.rated) return null;
  const max = Math.max(1, ...c.spread);
  const verdict =
    c.vsCrowd === undefined ? null : c.vsCrowd <= -0.4 ? 'a tough critic' : c.vsCrowd >= 0.4 ? 'easy to please' : 'right with the crowd';
  return (
    <Block title="You as a Critic" hint={`${c.rated} titles${c.episodeRatings ? ` and ${c.episodeRatings} episodes` : ''} rated`}>
      <div className="ins-tiles">
        <Tile n={c.avg !== undefined ? `★ ${fmtStars(c.avg)}` : '–'} label="Your average" />
        <Tile n={c.vsCrowd !== undefined ? signed(c.vsCrowd) : '–'} label="Vs. everyone" note={verdict ?? `Rate ${Math.max(0, 3 - c.compared)} more to compare`} />
      </div>
      <p className="ins-sub">How you rate</p>
      <div className="ins-spread" role="img" aria-label="How many titles you gave each rating">
        {c.spread.map((n, i) => (
          <div key={i} className="ins-spread__col">
            <span className="ins-spread__val">{n || ''}</span>
            <span className="ins-spread__bar" style={{ height: `${Math.max(3, (n / max) * 100)}%`, opacity: n ? 1 : 0.25 }} />
            <span className="ins-spread__lbl">{(i + 1) % 2 === 0 ? (i + 1) / 2 : ''}</span>
          </div>
        ))}
      </div>
      {c.lovedMore.length > 0 && (
        <>
          <p className="ins-sub">You liked more than most</p>
          <ul className="ins-list">
            {c.lovedMore.map((d) => (
              <TitleLine key={d.id} id={d.id} get={get} sub={`You ★ ${fmtStars(d.mine)} · Everyone ★ ${fmtStars(d.crowd)}`} value={signed(d.mine - d.crowd)} tone="up" />
            ))}
          </ul>
        </>
      )}
      {c.likedLess.length > 0 && (
        <>
          <p className="ins-sub">Not for you</p>
          <ul className="ins-list">
            {c.likedLess.map((d) => (
              <TitleLine key={d.id} id={d.id} get={get} sub={`You ★ ${fmtStars(d.mine)} · Everyone ★ ${fmtStars(d.crowd)}`} value={signed(d.mine - d.crowd)} tone="down" />
            ))}
          </ul>
        </>
      )}
    </Block>
  );
}

function Decades({ decades }: { decades: { decade: number; titles: number }[] }) {
  const max = Math.max(...decades.map((d) => d.titles));
  return (
    <>
      <p className="ins-sub">By decade</p>
      <div className="ins-week ins-decades" role="img" aria-label="Titles you've watched by the decade they came out">
        {decades.map((d) => (
          <div key={d.decade} className="ins-week__col">
            <span className="ins-week__val">{d.titles}</span>
            <span className="ins-week__bar" style={{ height: `${Math.max(3, (d.titles / max) * 100)}%` }} />
            <span className="ins-week__day">{`’${String(d.decade).slice(2)}s`}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="ins-block">
      <h2 className="t-section-title">{title}</h2>
      {hint && <p className="t-caption ins-block__hint">{hint}</p>}
      {children}
    </section>
  );
}

function Tile({ n, label, note, accent }: { n: number | string; label: string; note?: string; accent?: boolean }) {
  return (
    <div className={`ins-tile${accent ? ' is-accent' : ''}`}>
      <strong>{n}</strong>
      <span>{label}</span>
      {note && <em>{note}</em>}
    </div>
  );
}

function Callout({ icon, children }: { icon: 'star' | 'check' | 'film' | 'calendar'; children: ReactNode }) {
  return (
    <p className="ins-callout">
      <Icon name={icon} size={16} strokeWidth={2} />
      <span>{children}</span>
    </p>
  );
}

function TitleLine({ id, get, sub, value, rank, tone }: { id: string; get: Get; sub: string; value: string; rank?: number; tone?: 'up' | 'down' }) {
  const t = get(id);
  return (
    <li>
      <button type="button" className="ins-line" onClick={() => navigate({ name: 'show', id })} {...titleHold(id, t?.title)}>
        {rank !== undefined && <span className="ins-line__rank">{rank}</span>}
        <Artwork art={t?.artwork ?? { tone: '#1a1c22' }} kind="poster" size="w92" alt="" className="ins-line__poster" />
        <span className="ins-line__text">
          <span className="ins-line__title">{t?.title ?? '…'}</span>
          <span className="t-caption">{sub}</span>
        </span>
        <span className={`ins-line__val${tone ? ` is-${tone}` : ''}`}>{value}</span>
      </button>
    </li>
  );
}
