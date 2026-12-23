/**
 * Admin: everyone using the app, at a glance, with Premium and Suspend switches per person.
 * Only account-level info and counts: never anyone's messages, thoughts or library contents.
 * The server checks admin on every call (20_admin.sql); this screen is just the front door.
 */
import { openPremiumWelcome } from '../../components/PremiumWelcome';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { goBack } from '../../lib/router';
import { supabase } from '../../lib/supabase';
import { showToast } from '../../lib/toast';
import { useAccount } from '../../state/account';
import { toPerson } from '../../state/friends';

export interface AdminUser {
  id: string;
  email: string | null;
  name: string;
  username: string | null;
  provider: string;
  joined: string;
  last_sign_in: string | null;
  last_active: string | null;
  is_anonymous: boolean;
  suspended: boolean;
  premium: boolean;
  premium_until: string | null;
  is_admin: boolean;
  friends: number;
  titles: number;
  ratings: number;
  reports: number;
  invited_by: string | null;
  invited_by_name: string | null;
}

type Filter = 'all' | 'new' | 'active' | 'premium' | 'reported' | 'guests' | 'suspended';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['new', 'New'],
  ['active', 'Active'],
  ['premium', 'Premium'],
  ['reported', 'Reported'],
  ['guests', 'Guests'],
  ['suspended', 'Suspended'],
];

const WEEK = 7 * 864e5;
const within = (iso: string | null, ms: number) => Boolean(iso) && Date.now() - Date.parse(iso!) < ms;
const displayName = (u: AdminUser) => u.name || (u.username ? `@${u.username}` : u.is_anonymous ? 'Guest' : (u.email ?? 'No name'));

/** "just now", "5m ago", "3h ago", "4d ago", "Mar 3". */
export function ago(iso: string | null) {
  if (!iso) return 'never';
  const m = (Date.now() - Date.parse(iso)) / 6e4;
  if (m < 1) return 'just now';
  if (m < 60) return `${Math.floor(m)}m ago`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}h ago`;
  if (m < 60 * 24 * 30) return `${Math.floor(m / 1440)}d ago`;
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric', year: m > 60 * 24 * 300 ? 'numeric' : undefined });
}

export function AdminPage() {
  const account = useAccount();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_users');
    if (error) setError(/Admins only/.test(error.message) ? 'This account isn’t an admin.' : /function|schema/i.test(error.message) ? 'Run 20_admin.sql in Supabase first.' : error.message);
    else {
      setError(null);
      setUsers((data ?? []) as AdminUser[]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const all = users ?? [];
    const real = all.filter((u) => !u.is_anonymous);
    return {
      people: real.length,
      guests: all.length - real.length,
      active: all.filter((u) => within(u.last_active, WEEK)).length,
      fresh: all.filter((u) => within(u.joined, WEEK)).length,
      premium: all.filter((u) => u.premium).length,
      reported: all.filter((u) => u.reports > 0).length,
    };
  }, [users]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/^@/, '');
    return (users ?? []).filter((u) => {
      if (needle && ![u.name, u.username, u.email].some((v) => v?.toLowerCase().includes(needle))) return false;
      switch (filter) {
        case 'new':
          return within(u.joined, WEEK);
        case 'active':
          return within(u.last_active, WEEK);
        case 'premium':
          return u.premium;
        case 'reported':
          return u.reports > 0;
        case 'guests':
          return u.is_anonymous;
        case 'suspended':
          return u.suspended;
        default:
          return true;
      }
    });
  }, [users, q, filter]);

  const current = users?.find((u) => u.id === open) ?? null;

  if (!account.isAdmin && users === null && error) {
    return (
      <main className="screen admin">
        <AdminBar />
        <p className="admin__empty">{error}</p>
      </main>
    );
  }

  return (
    <main className="screen admin">
      <AdminBar onRefresh={load} />
      {error && <p className="admin__error">{error}</p>}

      <PendingAccess onDecided={load} />

      <section className="admin__stats" aria-label="At a glance">
        <Stat n={stats.people} label="People" hint={stats.guests ? `+${stats.guests} guest${stats.guests === 1 ? '' : 's'}` : undefined} onClick={() => setFilter('all')} />
        <Stat n={stats.active} label="Active this week" onClick={() => setFilter('active')} />
        <Stat n={stats.fresh} label="New this week" onClick={() => setFilter('new')} />
        <Stat n={stats.premium} label="Premium" onClick={() => setFilter('premium')} />
        {stats.reported > 0 && <Stat n={stats.reported} label="Reported" tone="warn" onClick={() => setFilter('reported')} />}
      </section>

      <div className="admin__search">
        <Icon name="search" size={18} strokeWidth={2} />
        <input type="search" placeholder="Search name, @username or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
      </div>
      <div className="search__chips admin__chips" role="tablist" aria-label="Show">
        {FILTERS.map(([f, label]) => (
          <button key={f} type="button" role="tab" aria-selected={filter === f} className={`genre-chip${filter === f ? ' is-active' : ''}`} onClick={() => setFilter(f)}>
            {label}
          </button>
        ))}
      </div>

      {users === null ? (
        <p className="admin__empty">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="admin__empty">Nobody here.</p>
      ) : (
        <ul className="admin__list">
          {shown.map((u) => (
            <li key={u.id}>
              <button type="button" className="admin-row" onClick={() => setOpen(u.id)}>
                <Avatar person={toPerson(u.id, u.name, u.username)} size={44} />
                <span className="admin-row__text">
                  <span className="admin-row__name">
                    {displayName(u)}
                    <Badges u={u} />
                  </span>
                  <span className="admin-row__sub">
                    {[u.username && u.name ? `@${u.username}` : null, `joined ${ago(u.joined)}`, u.last_active ? `active ${ago(u.last_active)}` : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Icon name="chevronRight" size={20} strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="admin-btn admin__preview" onClick={openPremiumWelcome}>
        Preview Premium Welcome
      </button>
      <p className="admin__note t-caption">
        <Icon name="lock" size={12} strokeWidth={2.2} /> Account info only. Messages, Thoughts and libraries stay private, even here.
      </p>

      {current && <UserSheet u={current} onClose={() => setOpen(null)} onChanged={load} onOpen={setOpen} me={account.userId} />}
    </main>
  );
}

function AdminBar({ onRefresh }: { onRefresh?: () => void }) {
  return (
    <header className="me-bar me-bar--titled">
      <button type="button" className="icon-btn" aria-label="Back" onClick={goBack}>
        <Icon name="chevronLeft" size={26} strokeWidth={2} />
      </button>
      <h1 className="me-bar__title">Admin</h1>
      {onRefresh ? (
        <button type="button" className="icon-btn" aria-label="Refresh" onClick={onRefresh}>
          <Icon name="rewatch" size={20} strokeWidth={2} />
        </button>
      ) : (
        <span className="me-bar__spacer" aria-hidden="true" />
      )}
    </header>
  );
}

function Stat({ n, label, hint, tone, onClick }: { n: number; label: string; hint?: string; tone?: 'warn'; onClick: () => void }) {
  return (
    <button type="button" className={`admin-stat${tone ? ` is-${tone}` : ''}`} onClick={onClick}>
      <strong>{n}</strong>
      <span>{label}</span>
      {hint && <span className="admin-stat__hint">{hint}</span>}
    </button>
  );
}

function Badges({ u }: { u: AdminUser }) {
  return (
    <>
      {u.is_admin && <span className="admin-badge">Admin</span>}
      {u.premium && <span className="admin-badge is-premium">Premium</span>}
      {u.is_anonymous && <span className="admin-badge is-muted">Guest</span>}
      {u.reports > 0 && <span className="admin-badge is-warn">{u.reports === 1 ? 'Reported' : `Reported ×${u.reports}`}</span>}
      {u.suspended && <span className="admin-badge is-danger">Suspended</span>}
    </>
  );
}

interface Report {
  what: string;
  reason: string | null;
  at: string;
  reporter_name: string;
}
interface LogEntry {
  action: string;
  detail: string | null;
  at: string;
  admin_name: string;
}

const PREMIUM_FOR: [string, number | null][] = [
  ['7 days', 7],
  ['30 days', 30],
  ['Forever', null],
];

function UserSheet({ u, onClose, onChanged, onOpen, me }: { u: AdminUser; onClose: () => void; onChanged: () => Promise<void>; onOpen: (id: string) => void; me?: string }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [premiumFor, setPremiumFor] = useState<number | null>(30);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDetails = useCallback(async () => {
    const [r, h] = await Promise.all([supabase.rpc('admin_reports', { target: u.id }), supabase.rpc('admin_history', { target: u.id })]);
    setReports((r.data ?? []) as Report[]);
    setLog((h.data ?? []) as LogEntry[]);
  }, [u.id]);
  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>, done: string) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) return showToast(error.message);
    showToast(done);
    await onChanged();
    loadDetails();
  };

  const setPremium = (on: boolean) =>
    act(
      () => supabase.rpc('admin_set_premium', { target: u.id, turn_on: on, until: on && premiumFor ? new Date(Date.now() + premiumFor * 864e5).toISOString() : null }),
      on ? `Premium on for ${displayName(u)}` : 'Premium off',
    );

  const setSuspended = (suspend: boolean) =>
    act(() => supabase.rpc('admin_set_suspended', { target: u.id, suspend, reason: suspend ? reason.trim() : null }), suspend ? 'Account suspended' : 'Account restored').then(() => {
      setConfirmSuspend(false);
      setReason('');
    });

  const signIn = u.is_anonymous ? 'Guest (no email)' : u.provider === 'google' ? 'Google' : 'Email code';
  const self = u.id === me;

  return (
    <Sheet title={displayName(u)} subtitle={[u.username ? `@${u.username}` : null, u.email].filter(Boolean).join(' · ') || undefined} onClose={onClose}>
      <div className="admin-user">
        <div className="admin-user__badges">
          <Badges u={u} />
        </div>
        <dl className="admin-facts">
          <div>
            <dt>Joined</dt>
            <dd>{new Date(u.joined).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</dd>
          </div>
          <div>
            <dt>Last active</dt>
            <dd>{ago(u.last_active)}</dd>
          </div>
          <div>
            <dt>Signs in with</dt>
            <dd>{signIn}</dd>
          </div>
          <div>
            <dt>Invited by</dt>
            <dd>
              {u.invited_by ? (
                <button type="button" className="admin-link" onClick={() => onOpen(u.invited_by!)}>
                  {u.invited_by_name || 'Someone'}
                </button>
              ) : (
                'Unknown'
              )}
            </dd>
          </div>
          <div>
            <dt>Friends</dt>
            <dd>{u.friends}</dd>
          </div>
          <div>
            <dt>Titles · Ratings</dt>
            <dd>
              {u.titles} · {u.ratings}
            </dd>
          </div>
        </dl>

        <p className="t-eyebrow admin-user__label">Premium</p>
        {u.premium ? (
          <div className="admin-card">
            <p className="admin-card__line">
              <span className="admin-badge is-premium">On</span> {u.premium_until ? `until ${new Date(u.premium_until).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : 'with no end date'}
            </p>
            <button type="button" className="admin-btn" disabled={busy} onClick={() => setPremium(false)}>
              Turn Premium Off
            </button>
          </div>
        ) : (
          <div className="admin-card">
            <div className="search__chips admin__chips" role="radiogroup" aria-label="How long">
              {PREMIUM_FOR.map(([label, days]) => (
                <button key={label} type="button" role="radio" aria-checked={premiumFor === days} className={`genre-chip${premiumFor === days ? ' is-active' : ''}`} onClick={() => setPremiumFor(days)}>
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className="admin-btn is-primary" disabled={busy} onClick={() => setPremium(true)}>
              Turn Premium On
            </button>
          </div>
        )}

        {reports.length > 0 && (
          <>
            <p className="t-eyebrow admin-user__label">Reports</p>
            <ul className="admin-feed">
              {reports.map((r, i) => (
                <li key={i}>
                  <strong>{r.what === 'other' ? 'Something' : r.what[0].toUpperCase() + r.what.slice(1)}</strong> reported by {r.reporter_name} · {ago(r.at)}
                  {r.reason && <span className="admin-feed__quote">“{r.reason}”</span>}
                </li>
              ))}
            </ul>
          </>
        )}

        {!self && !u.is_admin && (
          <>
            <p className="t-eyebrow admin-user__label">Account</p>
            {u.suspended ? (
              <div className="admin-card">
                <p className="admin-card__line">Suspended: they can’t sign in.</p>
                <button type="button" className="admin-btn" disabled={busy} onClick={() => setSuspended(false)}>
                  Restore Account
                </button>
              </div>
            ) : confirmSuspend ? (
              <div className="admin-card is-danger">
                <p className="admin-card__line">They’ll be signed out within the hour and can’t sign back in. Nothing is deleted, and you can restore them anytime.</p>
                <input className="text-input" placeholder="Reason (only admins see this)" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
                <div className="admin-card__row">
                  <button type="button" className="admin-btn" onClick={() => setConfirmSuspend(false)}>
                    Cancel
                  </button>
                  <button type="button" className="admin-btn is-danger" disabled={busy} onClick={() => setSuspended(true)}>
                    Suspend
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="admin-btn is-danger-quiet" onClick={() => setConfirmSuspend(true)}>
                Suspend Account…
              </button>
            )}
          </>
        )}

        <p className="t-eyebrow admin-user__label">History</p>
        {log.length ? (
          <ul className="admin-feed">
            {log.map((g, i) => (
              <li key={i}>
                <strong>{g.action}</strong>
                {g.detail ? ` ${g.detail}` : ''} · {g.admin_name} · {ago(g.at)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="t-caption admin-user__none">No admin changes yet.</p>
        )}
      </div>
    </Sheet>
  );
}

interface Pending {
  user_id: string;
  name: string | null;
  email: string | null;
  guest: boolean;
  requested_at: string;
}

/** New people waiting for approval (the same choice as the email's Approve / Deny buttons). */
function PendingAccess({ onDecided }: { onDecided: () => void }) {
  const [list, setList] = useState<Pending[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('pending_access');
    setList(error ? [] : ((data ?? []) as Pending[]));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  if (!list.length) return null;
  const decide = async (p: Pending, approve: boolean) => {
    setBusy(p.user_id);
    const { error } = await supabase.rpc('decide_access', { who: p.user_id, approve });
    setBusy(null);
    if (error) return showToast(`Couldn’t save that: ${error.message}`);
    showToast(`${p.guest ? 'Guest' : p.name || p.email} ${approve ? 'approved' : 'denied'}`);
    void load();
    onDecided();
  };
  return (
    <section className="admin-pending" aria-label="Waiting for approval">
      <h2 className="t-section-title">Waiting for approval · {list.length}</h2>
      {list.map((p) => (
        <div key={p.user_id} className="admin-pending__row">
          <span className="admin-pending__text">
            <b>{p.guest ? 'Guest' : p.name || 'No name'}</b>
            <span>
              {p.email || (p.guest ? 'Trying it as a guest' : '')} · {new Date(p.requested_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          </span>
          <button type="button" className="admin-btn" disabled={busy === p.user_id} onClick={() => void decide(p, false)}>
            Deny
          </button>
          <button type="button" className="admin-btn is-primary" disabled={busy === p.user_id} onClick={() => void decide(p, true)}>
            Approve
          </button>
        </div>
      ))}
    </section>
  );
}
