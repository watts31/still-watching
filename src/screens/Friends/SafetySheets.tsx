import { useState } from 'react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { navigate } from '../../lib/router';
import { showToast } from '../../lib/toast';
import { useFriends, type Person } from '../../state/friends';

type What = 'photo' | 'name' | 'bio' | 'message' | 'other';
const reasons: { what: What; label: string }[] = [
  { what: 'other', label: 'Harassment or bullying' },
  { what: 'photo', label: 'Inappropriate profile photo' },
  { what: 'name', label: 'Offensive name or bio' },
  { what: 'other', label: 'Spam or fake account' },
  { what: 'other', label: 'Something else' },
];

/** Report a person (or one of their messages). Reports go to the app's owner, never to them. */
export function ReportSheet({ person, message, onClose }: { person: Person; message?: string; onClose: () => void }) {
  const fr = useFriends();
  const [pick, setPick] = useState<number | null>(message ? 0 : null);
  const [note, setNote] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const first = person.name.split(' ')[0];
  return (
    <Sheet title={message ? 'Report message' : `Report ${first}`} subtitle={`${first} won’t know you reported them.`} onClose={onClose}>
      <div className="report">
        {message && <p className="report__quote">“{message.length > 140 ? `${message.slice(0, 140)}…` : message}”</p>}
        <div className="report__reasons" role="radiogroup" aria-label="What's wrong?">
          {reasons.map((r, i) => (
            <button key={r.label} type="button" role="radio" aria-checked={pick === i} className={`report__reason${pick === i ? ' is-on' : ''}`} onClick={() => setPick(i)}>
              {r.label}
            </button>
          ))}
        </div>
        <textarea className="text-input report__note" rows={2} maxLength={400} placeholder="Anything else? (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        {!fr.isBlocked(person.id) && (
          <label className="report__block">
            <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
            Also block {first}
          </label>
        )}
        <Button
          variant="primary"
          disabled={pick === null || busy}
          onClick={async () => {
            setBusy(true);
            const r = reasons[pick!];
            const reason = [message ? `Message: "${message.slice(0, 300)}"` : '', r.label, note.trim()].filter(Boolean).join(' · ');
            const err = await fr.report(person.id, message ? 'message' : r.what, reason);
            if (!err && alsoBlock) await fr.block(person.id);
            setBusy(false);
            if (err) return showToast(err);
            showToast(alsoBlock ? `Reported and blocked ${first}` : 'Thanks. We’ll take a look');
            onClose();
            if (alsoBlock) navigate({ name: 'friends' }, { replace: true });
          }}
        >
          {busy ? 'Sending…' : 'Send Report'}
        </Button>
      </div>
    </Sheet>
  );
}

/** Confirm blocking someone, with what it does in plain words. */
export function BlockSheet({ person, onClose }: { person: Person; onClose: () => void }) {
  const fr = useFriends();
  const [busy, setBusy] = useState(false);
  const first = person.name.split(' ')[0];
  return (
    <Sheet title={`Block ${first}?`} onClose={onClose}>
      <div className="report">
        <ul className="report__list">
          <li>You won’t be friends anymore</li>
          <li>Neither of you can send requests or one-on-one messages</li>
          <li>You won’t see each other in search</li>
          <li>{first} isn’t told. You can unblock anytime in Settings</li>
        </ul>
        <Button
          variant="primary"
          className="btn--danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const err = await fr.block(person.id);
            setBusy(false);
            if (err) return showToast(err);
            showToast(`Blocked ${first}`);
            onClose();
            navigate({ name: 'friends' }, { replace: true });
          }}
        >
          {busy ? 'Blocking…' : `Block ${first}`}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
